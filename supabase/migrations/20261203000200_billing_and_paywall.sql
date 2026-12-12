-- Phase 3 / M-23b (P3-3.6): billing, add-on, dan paywall. Lihat docs/plan/05 §8 dan DG-07.
-- Prinsip: klien tidak pernah menulis plan/limits. Satu-satunya jalur adalah
-- rpc_apply_payment_event (service_role) setelah webhook diverifikasi di server.

-- ---------------------------------------------------------------------------
-- Kuota album sebagai limit angka (docs/plan/05 §7) dan harga paket
-- ---------------------------------------------------------------------------
update public.plans set limits = limits || '{"album.max_photos": 0, "album.max_storage_mb": 0}'
  where key = 'free';
update public.plans set limits = limits || '{"album.max_photos": 500, "album.max_storage_mb": 2048}',
  price_idr = 149000
  where key = 'paid';
update public.plans set limits = limits || '{"album.max_photos": 500, "album.max_storage_mb": 2048}'
  where key = 'beta';

-- Grandfathering: wedding beta yang sudah ada memakai paket beta seumur hidupnya
-- (DG-07), termasuk kuota album baru. Trigger weddings_guard tidak berlaku bagi
-- pemilik migrasi.
update public.weddings
  set limits = limits || '{"album.max_photos": 500, "album.max_storage_mb": 2048}'
  where plan = 'beta';
update public.weddings
  set limits = limits || '{"album.max_photos": 0, "album.max_storage_mb": 0}'
  where plan = 'free';
update public.weddings
  set limits = limits || '{"album.max_photos": 500, "album.max_storage_mb": 2048}'
  where plan = 'paid';

-- ---------------------------------------------------------------------------
-- Pengaturan platform privat + saklar paywall
-- ---------------------------------------------------------------------------
create table private.platform_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
-- Paywall mati sampai pemilik mengaktifkannya saat peluncuran komersial:
--   update private.platform_settings set value = 'true' where key = 'paywall_enabled';
insert into private.platform_settings (key, value) values ('paywall_enabled', 'false');

create function private.new_wedding_plan_key()
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when coalesce((select value = 'true'::jsonb from private.platform_settings where key = 'paywall_enabled'), false)
      then 'free'
    else 'beta'
  end;
$$;

-- ---------------------------------------------------------------------------
-- Katalog add-on dan tabel transaksi
-- ---------------------------------------------------------------------------
create table public.addon_catalog (
  key text primary key,
  name text not null,
  price_idr bigint not null check (price_idr > 0),
  limit_key text not null check (limit_key in ('album.max_storage_mb', 'album.max_photos', 'ai.monthly_tokens')),
  increment integer not null check (increment > 0),
  is_active boolean not null default true
);
-- Harga placeholder; sesuaikan sebelum Gate G3.
insert into public.addon_catalog (key, name, price_idr, limit_key, increment) values
  ('storage_1gb', 'Tambahan storage album 1 GB', 29000, 'album.max_storage_mb', 1024),
  ('photos_250', 'Tambahan 250 foto album', 19000, 'album.max_photos', 250),
  ('ai_100k', 'Tambahan 100 ribu token AI', 25000, 'ai.monthly_tokens', 100000);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('plan', 'addon')),
  plan_key text references public.plans (key),
  addon_key text references public.addon_catalog (key),
  quantity integer not null default 1 check (quantity between 1 and 10),
  amount_idr bigint not null check (amount_idr > 0),
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'failed', 'expired', 'cancelled', 'refunded')),
  provider text not null check (provider in ('midtrans', 'fake')),
  provider_order_id text not null check (length(provider_order_id) between 8 and 50),
  payment_url text check (payment_url is null or length(payment_url) <= 1000),
  paid_at timestamptz,
  refunded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_order_id),
  constraint orders_kind_target check (
    (kind = 'plan' and plan_key is not null and addon_key is null)
    or (kind = 'addon' and addon_key is not null and plan_key is null)
  )
);
create index orders_wedding_idx on public.orders (wedding_id, created_at desc);
create trigger orders_set_updated_at before update on public.orders
  for each row execute function private.set_updated_at();

-- Jejak mentah webhook. `event_key` unik per provider membuat replay idempoten.
create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_key text not null check (length(event_key) between 1 and 300),
  order_id uuid references public.orders (id) on delete set null,
  provider_order_id text,
  target_status text,
  outcome text not null,
  payload jsonb not null default '{}'::jsonb,
  received_at timestamptz not null default now(),
  unique (provider, event_key)
);
create index payment_events_order_idx on public.payment_events (order_id);

-- Add-on yang sudah dibayar. Limit wedding dihitung ulang dari paket + add-on paid.
create table public.addons (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  order_id uuid not null unique references public.orders (id) on delete cascade,
  addon_key text not null references public.addon_catalog (key),
  quantity integer not null check (quantity between 1 and 10),
  created_at timestamptz not null default now()
);
create index addons_wedding_idx on public.addons (wedding_id);

alter table public.addon_catalog enable row level security;
alter table public.orders enable row level security;
alter table public.payment_events enable row level security;
alter table public.addons enable row level security;

revoke all on public.addon_catalog, public.orders, public.payment_events, public.addons
  from public, anon, authenticated;
grant select on public.addon_catalog to authenticated;
grant select on public.orders to authenticated;
grant select on public.addons to authenticated;

create policy addon_catalog_select on public.addon_catalog for select to authenticated
  using (is_active);
-- Tagihan hanya terlihat oleh owner wedding.
create policy orders_select on public.orders for select to authenticated
  using (private.is_owner(wedding_id));
create policy addons_select on public.addons for select to authenticated
  using (private.is_member(wedding_id));

-- ---------------------------------------------------------------------------
-- Hitung ulang plan/limits dari sumber kebenaran (paket + add-on paid)
-- ---------------------------------------------------------------------------
create function private.recompute_wedding_limits(p_wedding_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limits jsonb;
  v_row record;
begin
  select p.limits into v_limits
  from public.weddings w
  join public.plans p on p.key = w.plan
  where w.id = p_wedding_id;

  if v_limits is null then
    raise exception 'wedding_or_plan_missing';
  end if;

  for v_row in
    select c.limit_key, sum(a.quantity::bigint * c.increment) as extra
    from public.addons a
    join public.orders o on o.id = a.order_id and o.status = 'paid'
    join public.addon_catalog c on c.key = a.addon_key
    where a.wedding_id = p_wedding_id
    group by c.limit_key
  loop
    v_limits := jsonb_set(
      v_limits,
      array[v_row.limit_key],
      to_jsonb(coalesce((v_limits ->> v_row.limit_key)::bigint, 0) + v_row.extra)
    );
  end loop;

  update public.weddings set limits = v_limits where id = p_wedding_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Membuat tagihan (owner wedding). Harga selalu dari katalog server.
-- ---------------------------------------------------------------------------
create function private.create_order(
  p_wedding_id uuid, p_kind text, p_key text, p_quantity integer, p_provider text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_plan text;
  v_id uuid := gen_random_uuid();
  v_amount bigint;
  v_pending integer;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not private.is_owner(p_wedding_id) then
    raise exception 'owner_only' using errcode = '42501';
  end if;
  if p_provider not in ('midtrans', 'fake') then
    raise exception 'invalid_provider';
  end if;

  perform pg_advisory_xact_lock(hashtext('create_order:' || p_wedding_id::text));

  select w.plan into v_plan from public.weddings w where w.id = p_wedding_id for update;
  if v_plan is null then
    raise exception 'wedding_not_found';
  end if;

  select count(*) into v_pending
  from public.orders o
  where o.wedding_id = p_wedding_id and o.status = 'pending'
    and o.created_at > now() - interval '1 hour';
  if v_pending >= 5 then
    raise exception 'too_many_pending_orders';
  end if;

  if p_kind = 'plan' then
    if p_key <> 'paid' or v_plan <> 'free' then
      raise exception 'plan_not_purchasable';
    end if;
    select p.price_idr into v_amount from public.plans p where p.key = 'paid' and p.is_active;
    if v_amount is null or v_amount <= 0 then
      raise exception 'plan_price_missing';
    end if;
    insert into public.orders (id, wedding_id, user_id, kind, plan_key, quantity, amount_idr, provider, provider_order_id)
    values (v_id, p_wedding_id, v_user_id, 'plan', 'paid', 1, v_amount, p_provider,
            'MIR-' || replace(v_id::text, '-', ''));
  elsif p_kind = 'addon' then
    if v_plan not in ('paid', 'beta') then
      raise exception 'addon_requires_paid_plan';
    end if;
    if p_quantity is null or p_quantity not between 1 and 10 then
      raise exception 'invalid_quantity';
    end if;
    select c.price_idr * p_quantity into v_amount
    from public.addon_catalog c where c.key = p_key and c.is_active;
    if v_amount is null then
      raise exception 'addon_not_found';
    end if;
    insert into public.orders (id, wedding_id, user_id, kind, addon_key, quantity, amount_idr, provider, provider_order_id)
    values (v_id, p_wedding_id, v_user_id, 'addon', p_key, p_quantity, v_amount, p_provider,
            'MIR-' || replace(v_id::text, '-', ''));
  else
    raise exception 'invalid_kind';
  end if;

  return jsonb_build_object(
    'id', v_id,
    'provider_order_id', 'MIR-' || replace(v_id::text, '-', ''),
    'amount_idr', v_amount
  );
end;
$$;

create function public.rpc_create_order(
  p_wedding_id uuid, p_kind text, p_key text, p_quantity integer default 1,
  p_provider text default 'midtrans'
)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select private.create_order(p_wedding_id, p_kind, p_key, p_quantity, p_provider);
$$;

-- Menyimpan URL pembayaran dari gateway (service_role saja).
create function public.rpc_set_order_payment_url(p_order_id uuid, p_payment_url text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.orders set payment_url = p_payment_url
  where id = p_order_id and status = 'pending';
$$;

-- ---------------------------------------------------------------------------
-- Menerapkan event pembayaran (idempoten, anti-regresi, atomik)
-- ---------------------------------------------------------------------------
-- Mengembalikan: applied | duplicate | noop | ignored_regression | unknown_order
--                | amount_mismatch | invalid_status
create function private.apply_payment_event(
  p_provider text,
  p_event_key text,
  p_provider_order_id text,
  p_gross_amount bigint,
  p_target_status text,
  p_payload jsonb
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_event_id uuid;
  v_outcome text;
begin
  if p_target_status not in ('paid', 'failed', 'expired', 'cancelled', 'refunded', 'pending') then
    return 'invalid_status';
  end if;

  insert into public.payment_events (provider, event_key, provider_order_id, target_status, outcome, payload)
  values (p_provider, p_event_key, p_provider_order_id, p_target_status, 'received',
          coalesce(p_payload, '{}'::jsonb))
  on conflict (provider, event_key) do nothing
  returning id into v_event_id;

  if v_event_id is null then
    return 'duplicate';
  end if;

  select * into v_order
  from public.orders o
  where o.provider = p_provider and o.provider_order_id = p_provider_order_id
  for update;

  if not found then
    update public.payment_events set outcome = 'unknown_order' where id = v_event_id;
    return 'unknown_order';
  end if;

  update public.payment_events set order_id = v_order.id where id = v_event_id;

  if p_target_status in ('paid', 'refunded') and p_gross_amount is distinct from v_order.amount_idr then
    update public.payment_events set outcome = 'amount_mismatch' where id = v_event_id;
    perform private.write_audit_log(v_order.wedding_id, 'system', p_provider, 'billing.amount_mismatch',
      'order', v_order.id::text,
      jsonb_build_object('expected', v_order.amount_idr, 'got', p_gross_amount));
    return 'amount_mismatch';
  end if;

  if p_target_status = v_order.status then
    v_outcome := 'noop';
  elsif v_order.status = 'refunded'
     or (v_order.status = 'paid' and p_target_status <> 'refunded')
     or (v_order.status = 'pending' and p_target_status = 'refunded')
     or p_target_status = 'pending' then
    -- Urutan terbalik atau status turun: abaikan (mis. `pending` datang setelah `paid`).
    v_outcome := 'ignored_regression';
  elsif p_target_status = 'paid' then
    update public.orders set status = 'paid', paid_at = now() where id = v_order.id;
    if v_order.kind = 'plan' then
      update public.weddings set plan = v_order.plan_key where id = v_order.wedding_id;
    else
      insert into public.addons (wedding_id, order_id, addon_key, quantity)
      values (v_order.wedding_id, v_order.id, v_order.addon_key, v_order.quantity);
    end if;
    perform private.recompute_wedding_limits(v_order.wedding_id);
    v_outcome := 'applied';
  elsif p_target_status = 'refunded' then
    update public.orders set status = 'refunded', refunded_at = now() where id = v_order.id;
    if v_order.kind = 'plan' then
      update public.weddings set plan = 'free' where id = v_order.wedding_id and plan = v_order.plan_key;
    end if;
    perform private.recompute_wedding_limits(v_order.wedding_id);
    v_outcome := 'applied';
  else
    update public.orders set status = p_target_status where id = v_order.id;
    v_outcome := 'applied';
  end if;

  update public.payment_events set outcome = v_outcome where id = v_event_id;
  perform private.write_audit_log(v_order.wedding_id, 'system', p_provider, 'billing.' || v_outcome,
    'order', v_order.id::text,
    jsonb_build_object('target', p_target_status, 'from', v_order.status));
  return v_outcome;
end;
$$;

create function public.rpc_apply_payment_event(
  p_provider text, p_event_key text, p_provider_order_id text,
  p_gross_amount bigint, p_target_status text, p_payload jsonb default '{}'::jsonb
)
returns text
language sql
security definer
set search_path = ''
as $$
  select private.apply_payment_event(
    p_provider, p_event_key, p_provider_order_id, p_gross_amount, p_target_status, p_payload
  );
$$;

revoke all on function
  private.recompute_wedding_limits(uuid),
  private.create_order(uuid, text, text, integer, text),
  public.rpc_create_order(uuid, text, text, integer, text),
  public.rpc_set_order_payment_url(uuid, text),
  private.apply_payment_event(text, text, text, bigint, text, jsonb),
  public.rpc_apply_payment_event(text, text, text, bigint, text, jsonb),
  private.new_wedding_plan_key()
from public, anon, authenticated;

grant execute on function
  private.create_order(uuid, text, text, integer, text),
  public.rpc_create_order(uuid, text, text, integer, text)
to authenticated, service_role;
grant execute on function
  private.recompute_wedding_limits(uuid),
  public.rpc_set_order_payment_url(uuid, text),
  private.apply_payment_event(text, text, text, bigint, text, jsonb),
  public.rpc_apply_payment_event(text, text, text, bigint, text, jsonb),
  private.new_wedding_plan_key()
to service_role;

-- ---------------------------------------------------------------------------
-- create_wedding memakai paket 'free' bila paywall aktif, selain itu 'beta'
-- ---------------------------------------------------------------------------
do $$
declare
  v_def text;
begin
  select pg_get_functiondef(p.oid) into v_def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'create_wedding';
  if v_def !~ 'where p\.key = ''beta''' then
    raise exception 'create_wedding: pola paket beta tidak ditemukan';
  end if;
  v_def := replace(v_def, 'where p.key = ''beta''', 'where p.key = private.new_wedding_plan_key()');
  execute v_def;
end;
$$;
