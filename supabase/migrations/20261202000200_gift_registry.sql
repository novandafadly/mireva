-- Phase 2.1 (M-14): Wishlist Kado / Gift Registry (F-13).
-- Platform tidak pernah memegang dana tamu (D-022); klaim anti-race pakai SELECT ... FOR UPDATE.
-- Lihat docs/plan/04-phase-2-differentiators.md §2.

-- Perluas regex storage_object_access untuk mencakup folder `registry` di `wedding-files`.
create or replace function private.storage_object_access(p_name text, p_level text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select case
    when p_name ~ ('^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
        || '(planning|budget|vendors|guests|invitation|event_day|registry)/.+$')
      then private.has_access(split_part(p_name, '/', 1)::uuid, split_part(p_name, '/', 2), p_level)
    else false
  end;
$$;

create table public.registry_items (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 120),
  description text not null default '' check (length(description) <= 500),
  mode text not null check (mode in ('whole', 'group', 'fund')),
  target_amount bigint check (target_amount is null or (target_amount >= 1 and target_amount <= 1000000000000)),
  external_url text not null default '' check (length(external_url) <= 500),
  photo_path text check (photo_path is null or length(photo_path) <= 400),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, wedding_id),
  constraint registry_items_target_required check (
    mode = 'whole' or (target_amount is not null and target_amount >= 1)
  )
);

create index registry_items_wedding_idx on public.registry_items (wedding_id, sort_order, created_at);

create trigger registry_items_set_updated_at
  before update on public.registry_items
  for each row execute function private.set_updated_at();

create table public.registry_claims (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  item_id uuid not null,
  guest_id uuid,
  claimer_name text not null check (length(btrim(claimer_name)) between 1 and 120),
  claimer_contact text not null default '' check (length(claimer_contact) <= 120),
  amount bigint check (amount is null or (amount >= 1 and amount <= 1000000000000)),
  note text not null default '' check (length(note) <= 500),
  is_anonymous boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled', 'expired')),
  expires_at timestamptz not null default (now() + interval '7 days'),
  confirmed_at timestamptz,
  gift_id uuid references public.gifts (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint registry_claims_item_fkey
    foreign key (item_id, wedding_id)
    references public.registry_items (id, wedding_id)
    on delete cascade,
  constraint registry_claims_guest_fkey
    foreign key (guest_id, wedding_id)
    references public.guests (id, wedding_id)
    on delete set null (guest_id)
);

create index registry_claims_item_idx on public.registry_claims (item_id, status, expires_at);
create index registry_claims_wedding_idx on public.registry_claims (wedding_id, created_at desc);

create trigger registry_claims_set_updated_at
  before update on public.registry_claims
  for each row execute function private.set_updated_at();

-- Klaim item anti-race menggunakan SELECT ... FOR UPDATE (service_role only).
create function private.claim_registry_item(
  p_slug text,
  p_item_id uuid,
  p_claimer_name text,
  p_amount bigint default null,
  p_invite_token text default null,
  p_claimer_contact text default '',
  p_note text default '',
  p_is_anonymous boolean default false,
  p_ttl_hours integer default 168
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_wedding_id uuid;
  v_item public.registry_items%rowtype;
  v_guest_id uuid;
  v_active_count integer;
  v_active_sum bigint;
  v_claim_id uuid;
  v_expires_at timestamptz;
  v_name text;
begin
  v_name := btrim(coalesce(p_claimer_name, ''));
  if length(v_name) < 1 or length(v_name) > 120 then
    raise exception 'invalid_claimer_name' using errcode = '22023';
  end if;

  select inv.wedding_id into v_wedding_id
  from public.invitations inv
  join public.weddings w on w.id = inv.wedding_id
  where lower(inv.slug::text) = lower(btrim(coalesce(p_slug, '')))
    and inv.status = 'published'
    and w.status = 'active';

  if v_wedding_id is null then
    raise exception 'invitation_not_found' using errcode = 'P0001';
  end if;

  -- Kunci baris item untuk mencegah race condition antar klaim bersamaan.
  select * into v_item
  from public.registry_items
  where id = p_item_id
    and wedding_id = v_wedding_id
  for update;

  if not found or not v_item.is_active then
    raise exception 'registry_item_unavailable' using errcode = 'P0001';
  end if;

  if p_invite_token is not null and btrim(p_invite_token) <> '' then
    select g.id into v_guest_id
    from public.guests g
    where g.wedding_id = v_wedding_id
      and g.invite_token = btrim(p_invite_token);
  end if;

  select
    count(*)::int,
    coalesce(sum(c.amount), 0)::bigint
  into v_active_count, v_active_sum
  from public.registry_claims c
  where c.item_id = v_item.id
    and (
      c.status = 'confirmed'
      or (c.status = 'pending' and c.expires_at > now())
    );

  if v_item.mode = 'whole' then
    if v_active_count > 0 then
      raise exception 'item_already_claimed' using errcode = 'P0001';
    end if;
  else
    if p_amount is null or p_amount < 1 then
      raise exception 'amount_required' using errcode = '22023';
    end if;
    if v_active_sum + p_amount > v_item.target_amount then
      raise exception 'amount_exceeds_target' using errcode = 'P0001';
    end if;
  end if;

  v_expires_at := now() + make_interval(hours => least(greatest(coalesce(p_ttl_hours, 168), 1), 720));

  insert into public.registry_claims (
    wedding_id,
    item_id,
    guest_id,
    claimer_name,
    claimer_contact,
    amount,
    note,
    is_anonymous,
    status,
    expires_at
  )
  values (
    v_wedding_id,
    v_item.id,
    v_guest_id,
    v_name,
    left(btrim(coalesce(p_claimer_contact, '')), 120),
    case when v_item.mode = 'whole' then v_item.target_amount else p_amount end,
    left(btrim(coalesce(p_note, '')), 500),
    coalesce(p_is_anonymous, false),
    'pending',
    v_expires_at
  )
  returning id into v_claim_id;

  return jsonb_build_object(
    'claim_id', v_claim_id,
    'item_id', v_item.id,
    'status', 'pending',
    'expires_at', v_expires_at
  );
end;
$$;

create function public.rpc_claim_registry_item(
  p_slug text,
  p_item_id uuid,
  p_claimer_name text,
  p_amount bigint default null,
  p_invite_token text default null,
  p_claimer_contact text default '',
  p_note text default '',
  p_is_anonymous boolean default false,
  p_ttl_hours integer default 168
)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select private.claim_registry_item(
    p_slug,
    p_item_id,
    p_claimer_name,
    p_amount,
    p_invite_token,
    p_claimer_contact,
    p_note,
    p_is_anonymous,
    p_ttl_hours
  );
$$;

-- Konfirmasi klaim oleh owner/editor registry -> membuat tepat 1 baris gifts (idempoten).
create function private.confirm_registry_claim(
  p_wedding_id uuid,
  p_claim_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_claim public.registry_claims%rowtype;
  v_item public.registry_items%rowtype;
  v_gift_id uuid;
begin
  if not private.has_access(p_wedding_id, 'registry', 'edit') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_claim
  from public.registry_claims
  where id = p_claim_id
    and wedding_id = p_wedding_id
  for update;

  if not found then
    raise exception 'claim_not_found' using errcode = 'P0001';
  end if;

  if v_claim.status = 'confirmed' and v_claim.gift_id is not null then
    return v_claim.gift_id;
  end if;

  if v_claim.status not in ('pending', 'confirmed') then
    raise exception 'claim_cannot_be_confirmed' using errcode = 'P0001';
  end if;

  select * into v_item
  from public.registry_items
  where id = v_claim.item_id
    and wedding_id = p_wedding_id;

  insert into public.gifts (
    wedding_id,
    guest_id,
    kind,
    amount,
    label,
    description,
    source
  )
  values (
    p_wedding_id,
    v_claim.guest_id,
    case when v_item.mode = 'whole' then 'gift_item' else 'envelope_digital' end,
    v_claim.amount,
    left(v_item.title, 120),
    left(
      case
        when v_claim.is_anonymous then 'Wishlist (Anonim)'
        else 'Wishlist oleh ' || v_claim.claimer_name
      end || case when v_claim.note <> '' then ' — ' || v_claim.note else '' end,
      500
    ),
    'registry'
  )
  returning id into v_gift_id;

  update public.registry_claims
  set
    status = 'confirmed',
    confirmed_at = coalesce(confirmed_at, now()),
    gift_id = v_gift_id
  where id = v_claim.id;

  return v_gift_id;
end;
$$;

create function public.rpc_confirm_registry_claim(
  p_wedding_id uuid,
  p_claim_id uuid
)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select private.confirm_registry_claim(p_wedding_id, p_claim_id);
$$;

-- Bersihkan klaim pending yang melewati expires_at (dipanggil cron).
create function private.expire_registry_claims()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.registry_claims
  set status = 'expired'
  where status = 'pending'
    and expires_at <= now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create function public.rpc_expire_registry_claims()
returns integer
language sql
security definer
set search_path = ''
as $$
  select private.expire_registry_claims();
$$;

-- RLS & Grants (D-026)
alter table public.registry_items enable row level security;
alter table public.registry_claims enable row level security;

revoke all on public.registry_items, public.registry_claims from public, anon, authenticated;
grant select, insert, update, delete on public.registry_items to authenticated;
grant select, update (status) on public.registry_claims to authenticated;

create policy registry_items_select on public.registry_items
  for select to authenticated
  using (private.has_access(wedding_id, 'registry', 'view'));
create policy registry_items_insert on public.registry_items
  for insert to authenticated
  with check (private.has_access(wedding_id, 'registry', 'edit'));
create policy registry_items_update on public.registry_items
  for update to authenticated
  using (private.has_access(wedding_id, 'registry', 'edit'))
  with check (private.has_access(wedding_id, 'registry', 'edit'));
create policy registry_items_delete on public.registry_items
  for delete to authenticated
  using (private.has_access(wedding_id, 'registry', 'edit'));

create policy registry_claims_select on public.registry_claims
  for select to authenticated
  using (private.has_access(wedding_id, 'registry', 'view'));
create policy registry_claims_update_cancel on public.registry_claims
  for update to authenticated
  using (private.has_access(wedding_id, 'registry', 'edit'))
  with check (private.has_access(wedding_id, 'registry', 'edit') and status = 'cancelled');

revoke all on function
  private.claim_registry_item(text, uuid, text, bigint, text, text, text, boolean, integer),
  public.rpc_claim_registry_item(text, uuid, text, bigint, text, text, text, boolean, integer),
  private.confirm_registry_claim(uuid, uuid),
  public.rpc_confirm_registry_claim(uuid, uuid),
  private.expire_registry_claims(),
  public.rpc_expire_registry_claims()
from public, anon, authenticated;

grant execute on function
  private.claim_registry_item(text, uuid, text, bigint, text, text, text, boolean, integer),
  public.rpc_claim_registry_item(text, uuid, text, bigint, text, text, text, boolean, integer),
  private.expire_registry_claims(),
  public.rpc_expire_registry_claims()
to service_role;

grant execute on function
  public.rpc_confirm_registry_claim(uuid, uuid)
to authenticated, service_role;
