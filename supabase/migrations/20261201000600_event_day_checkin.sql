-- Modul 1.8 (M-12): crew_access, crew_devices, checkins (idempoten & indeks unik parsial),
-- gifts, service RPC crew_check_in, pembaruan view guest_status, dan publikasi Realtime.
-- Lihat docs/SPEC.md bagian 4.1 & 5, serta docs/plan/03-phase-1-mvp-completion.md §6.

-- ---------------------------------------------------------------------------
-- Akses & perangkat crew
-- ---------------------------------------------------------------------------
create table public.crew_access (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  label text not null check (length(btrim(label)) between 1 and 80),
  token_hash text not null unique check (length(token_hash) = 64),
  pin_hash text not null check (length(pin_hash) >= 10),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  failed_attempts integer not null default 0 check (failed_attempts >= 0),
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, wedding_id)
);

create index crew_access_wedding_idx on public.crew_access (wedding_id, revoked_at);

create trigger crew_access_set_updated_at before update on public.crew_access
  for each row execute function private.set_updated_at();

create table public.crew_devices (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  crew_access_id uuid not null,
  device_name text not null check (length(btrim(device_name)) between 1 and 80),
  session_token_hash text not null unique check (length(session_token_hash) = 64),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, wedding_id),
  constraint crew_devices_access_fkey
    foreign key (crew_access_id, wedding_id)
    references public.crew_access (id, wedding_id)
    on delete cascade
);

create index crew_devices_wedding_idx on public.crew_devices (wedding_id, crew_access_id);

create trigger crew_devices_set_updated_at before update on public.crew_devices
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Check-in hari H
-- ---------------------------------------------------------------------------
create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  guest_id uuid not null,
  event_session_id uuid not null,
  pax_actual integer not null default 1 check (pax_actual between 1 and 50),
  method text not null check (method in ('qr', 'manual', 'walk_in')),
  checked_in_at timestamptz not null default now(),
  received_at timestamptz not null default now(),
  crew_device_id uuid,
  member_id uuid,
  client_op_id uuid not null unique,
  voided_at timestamptz,
  voided_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, wedding_id),
  constraint checkins_guest_fkey
    foreign key (guest_id, wedding_id)
    references public.guests (id, wedding_id)
    on delete cascade,
  constraint checkins_session_fkey
    foreign key (event_session_id, wedding_id)
    references public.event_sessions (id, wedding_id)
    on delete cascade,
  constraint checkins_device_fkey
    foreign key (crew_device_id, wedding_id)
    references public.crew_devices (id, wedding_id)
    on delete set null (crew_device_id),
  constraint checkins_member_fkey
    foreign key (member_id, wedding_id)
    references public.wedding_members (id, wedding_id)
    on delete set null (member_id)
);

-- Pencegah check-in ganda (tetap mengizinkan check-in ulang setelah void).
create unique index checkins_active_guest_session_idx
  on public.checkins (guest_id, event_session_id)
  where voided_at is null;

create index checkins_wedding_received_idx
  on public.checkins (wedding_id, received_at desc);

-- Security invoker: klien (owner) hanya boleh mengubah voided_at & voided_by.
create function private.checkins_void_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon')
    and (to_jsonb(new) - 'voided_at' - 'voided_by' - 'updated_at')
      <> (to_jsonb(old) - 'voided_at' - 'voided_by' - 'updated_at') then
    raise exception 'only_void_fields_editable' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger checkins_void_guard before update on public.checkins
  for each row execute function private.checkins_void_guard();
create trigger checkins_set_updated_at before update on public.checkins
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Amplop & kado (dicatat minimal saat check-in; rekap penuh di Fase 2)
-- ---------------------------------------------------------------------------
create table public.gifts (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  guest_id uuid,
  checkin_id uuid,
  kind text not null check (kind in ('envelope_cash', 'envelope_digital', 'gift_item')),
  amount bigint check (amount is null or (amount >= 0 and amount <= 1000000000000)),
  label text not null default '' check (length(label) <= 120),
  description text not null default '' check (length(description) <= 500),
  source text not null default 'checkin' check (source in ('checkin', 'manual', 'registry')),
  client_op_id uuid unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint gifts_guest_fkey
    foreign key (guest_id, wedding_id)
    references public.guests (id, wedding_id)
    on delete set null (guest_id),
  constraint gifts_checkin_fkey
    foreign key (checkin_id, wedding_id)
    references public.checkins (id, wedding_id)
    on delete set null (checkin_id)
);

create index gifts_wedding_idx on public.gifts (wedding_id, created_at desc);

create trigger gifts_set_updated_at before update on public.gifts
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Service RPC: crew_check_in (idempoten, walk-in, duplikat, amplop opsional)
-- ---------------------------------------------------------------------------
create function private.crew_check_in(
  p_wedding_id uuid,
  p_crew_device_id uuid,
  p_event_session_id uuid,
  p_client_op_id uuid,
  p_guest_id uuid default null,
  p_pax_actual integer default 1,
  p_method text default 'qr',
  p_qr_token text default null,
  p_checked_in_at timestamptz default now(),
  p_walk_in_name text default null,
  p_gift_kind text default null,
  p_gift_label text default null,
  p_gift_description text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing record;
  v_guest record;
  v_checkin_id uuid;
  v_guest_id uuid;
  v_pax_quota integer := 1;
  v_over_quota boolean := false;
  v_existing_active record;
begin
  if p_pax_actual is null or p_pax_actual < 1 or p_pax_actual > 50 then
    raise exception 'invalid_pax_actual' using errcode = '22023';
  end if;
  if p_method not in ('qr', 'manual', 'walk_in') then
    raise exception 'invalid_method' using errcode = '22023';
  end if;

  -- 1. Idempotensi berdasarkan client_op_id
  select c.id, c.guest_id, c.pax_actual, g.pax_quota
  into v_existing
  from public.checkins c
  join public.guests g on g.id = c.guest_id
  where c.client_op_id = p_client_op_id
    and c.wedding_id = p_wedding_id;

  if found then
    return jsonb_build_object(
      'status', 'idempotent',
      'checkin_id', v_existing.id,
      'guest_id', v_existing.guest_id,
      'pax_actual', v_existing.pax_actual,
      'over_quota', (v_existing.pax_actual > v_existing.pax_quota)
    );
  end if;

  -- Pastikan wedding aktif dan sesi acara milik wedding ini
  if not exists (
    select 1
    from public.event_sessions es
    join public.weddings w on w.id = es.wedding_id
    where es.id = p_event_session_id
      and es.wedding_id = p_wedding_id
      and w.status = 'active'
  ) then
    raise exception 'invalid_session' using errcode = 'P0001';
  end if;

  -- 2. Tentukan / buat tamu
  if p_method = 'walk_in' and p_guest_id is null then
    if p_walk_in_name is null or length(btrim(p_walk_in_name)) = 0 then
      raise exception 'walk_in_name_required' using errcode = '22023';
    end if;

    insert into public.guests (wedding_id, name, pax_quota, source)
    values (p_wedding_id, left(btrim(p_walk_in_name), 120), p_pax_actual, 'walk_in')
    returning id, pax_quota into v_guest_id, v_pax_quota;

    insert into public.guest_sessions (wedding_id, guest_id, event_session_id)
    values (p_wedding_id, v_guest_id, p_event_session_id)
    on conflict do nothing;
  elsif p_method = 'qr' and p_guest_id is null then
    select g.id, g.pax_quota into v_guest
    from public.guests g
    where g.wedding_id = p_wedding_id
      and g.qr_token = p_qr_token;
    if not found then
      raise exception 'guest_not_found' using errcode = 'P0001';
    end if;
    v_guest_id := v_guest.id;
    v_pax_quota := v_guest.pax_quota;
  else
    select g.id, g.pax_quota into v_guest
    from public.guests g
    where g.wedding_id = p_wedding_id
      and g.id = p_guest_id;
    if not found then
      raise exception 'guest_not_found' using errcode = 'P0001';
    end if;
    v_guest_id := v_guest.id;
    v_pax_quota := v_guest.pax_quota;
  end if;

  v_over_quota := p_pax_actual > v_pax_quota;

  -- 3. Insert check-in; tangkap bentrok indeks unik parsial untuk laporan duplikat
  begin
    insert into public.checkins (
      wedding_id, guest_id, event_session_id, pax_actual, method,
      checked_in_at, received_at, crew_device_id, client_op_id
    )
    values (
      p_wedding_id, v_guest_id, p_event_session_id, p_pax_actual, p_method,
      coalesce(p_checked_in_at, now()), now(), p_crew_device_id, p_client_op_id
    )
    returning id into v_checkin_id;
  exception
    when unique_violation then
      select
        c.id,
        c.checked_in_at,
        c.pax_actual,
        coalesce(d.device_name, 'Perangkat lain') as device_name
      into v_existing_active
      from public.checkins c
      left join public.crew_devices d on d.id = c.crew_device_id
      where c.guest_id = v_guest_id
        and c.event_session_id = p_event_session_id
        and c.voided_at is null
      limit 1;

      return jsonb_build_object(
        'status', 'duplicate',
        'guest_id', v_guest_id,
        'existing_checkin', jsonb_build_object(
          'id', v_existing_active.id,
          'checked_in_at', v_existing_active.checked_in_at,
          'pax_actual', v_existing_active.pax_actual,
          'device_name', v_existing_active.device_name
        )
      );
  end;

  -- 4. Catat amplop/kado opsional bila crew menandainya saat check-in
  if p_gift_kind in ('envelope_cash', 'envelope_digital', 'gift_item') then
    insert into public.gifts (
      wedding_id, guest_id, checkin_id, kind, label, description, source, client_op_id
    )
    values (
      p_wedding_id,
      v_guest_id,
      v_checkin_id,
      p_gift_kind,
      left(coalesce(btrim(p_gift_label), ''), 120),
      left(coalesce(btrim(p_gift_description), ''), 500),
      'checkin',
      p_client_op_id
    )
    on conflict (client_op_id) do nothing;
  end if;

  return jsonb_build_object(
    'status', 'checked_in',
    'checkin_id', v_checkin_id,
    'guest_id', v_guest_id,
    'pax_actual', p_pax_actual,
    'pax_quota', v_pax_quota,
    'over_quota', v_over_quota
  );
end;
$$;

-- Wrapper tipis di public: HANYA untuk service_role (D-026, Vol. 02 §3 #7).
create function public.rpc_crew_check_in(
  p_wedding_id uuid,
  p_crew_device_id uuid,
  p_event_session_id uuid,
  p_client_op_id uuid,
  p_guest_id uuid default null,
  p_pax_actual integer default 1,
  p_method text default 'qr',
  p_qr_token text default null,
  p_checked_in_at timestamptz default now(),
  p_walk_in_name text default null,
  p_gift_kind text default null,
  p_gift_label text default null,
  p_gift_description text default null
)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select private.crew_check_in(
    p_wedding_id, p_crew_device_id, p_event_session_id, p_client_op_id,
    p_guest_id, p_pax_actual, p_method, p_qr_token, p_checked_in_at,
    p_walk_in_name, p_gift_kind, p_gift_label, p_gift_description
  );
$$;

-- ---------------------------------------------------------------------------
-- Pembaruan view guest_status (menambahkan prioritas tertinggi: checked_in)
-- ---------------------------------------------------------------------------
create or replace view public.guest_status
with (security_invoker = true) as
select
  g.id as guest_id,
  g.wedding_id,
  case
    when exists (
      select 1 from public.checkins c
      where c.guest_id = g.id and c.voided_at is null
    ) then 'checked_in'
    when exists (
      select 1 from public.rsvps r
      where r.guest_id = g.id and r.status = 'attending'
    ) then 'rsvp_attending'
    when exists (
      select 1 from public.rsvps r
      where r.guest_id = g.id
    ) then 'rsvp_declined'
    when g.opened_at is not null then 'opened'
    when g.sent_at is not null then 'sent'
    else 'not_sent'
  end as status
from public.guests g;

-- ---------------------------------------------------------------------------
-- Publikasi Realtime untuk dasbor owner Hari-H
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.checkins;
    exception when duplicate_object then null;
    end;
    begin
      alter publication supabase_realtime add table public.rsvps;
    exception when duplicate_object then null;
    end;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Hak (D-026)
-- ---------------------------------------------------------------------------
revoke all on public.crew_access, public.crew_devices, public.checkins, public.gifts
  from public, anon, authenticated;
grant select, insert, update, delete on public.crew_access, public.crew_devices, public.gifts
  to authenticated;
-- checkins: anggota event_day:edit bisa insert manual, owner bisa update (hanya voided_*).
grant select, insert, update on public.checkins to authenticated;

revoke all on function
  private.checkins_void_guard(),
  private.crew_check_in(uuid, uuid, uuid, uuid, uuid, integer, text, text, timestamptz, text, text, text, text),
  public.rpc_crew_check_in(uuid, uuid, uuid, uuid, uuid, integer, text, text, timestamptz, text, text, text, text)
from public, anon, authenticated;

grant execute on function
  private.crew_check_in(uuid, uuid, uuid, uuid, uuid, integer, text, text, timestamptz, text, text, text, text),
  public.rpc_crew_check_in(uuid, uuid, uuid, uuid, uuid, integer, text, text, timestamptz, text, text, text, text)
to service_role;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.crew_access enable row level security;
alter table public.crew_devices enable row level security;
alter table public.checkins enable row level security;
alter table public.gifts enable row level security;

create policy crew_access_select on public.crew_access for select to authenticated
  using (private.has_access(wedding_id, 'event_day', 'view'));
create policy crew_access_insert on public.crew_access for insert to authenticated
  with check (private.has_access(wedding_id, 'event_day', 'edit'));
create policy crew_access_update on public.crew_access for update to authenticated
  using (private.has_access(wedding_id, 'event_day', 'edit'))
  with check (private.has_access(wedding_id, 'event_day', 'edit'));
create policy crew_access_delete on public.crew_access for delete to authenticated
  using (private.has_access(wedding_id, 'event_day', 'edit'));

create policy crew_devices_select on public.crew_devices for select to authenticated
  using (private.has_access(wedding_id, 'event_day', 'view'));
create policy crew_devices_insert on public.crew_devices for insert to authenticated
  with check (private.has_access(wedding_id, 'event_day', 'edit'));
create policy crew_devices_update on public.crew_devices for update to authenticated
  using (private.has_access(wedding_id, 'event_day', 'edit'))
  with check (private.has_access(wedding_id, 'event_day', 'edit'));
create policy crew_devices_delete on public.crew_devices for delete to authenticated
  using (private.has_access(wedding_id, 'event_day', 'edit'));

create policy checkins_select on public.checkins for select to authenticated
  using (private.has_access(wedding_id, 'event_day', 'view'));
create policy checkins_insert on public.checkins for insert to authenticated
  with check (private.has_access(wedding_id, 'event_day', 'edit'));
create policy checkins_update on public.checkins for update to authenticated
  using (private.is_owner(wedding_id) and private.has_access(wedding_id, 'event_day', 'edit'))
  with check (private.is_owner(wedding_id) and private.has_access(wedding_id, 'event_day', 'edit'));

create policy gifts_select on public.gifts for select to authenticated
  using (private.has_access(wedding_id, 'budget', 'view'));
create policy gifts_insert on public.gifts for insert to authenticated
  with check (private.has_access(wedding_id, 'budget', 'edit'));
create policy gifts_update on public.gifts for update to authenticated
  using (private.has_access(wedding_id, 'budget', 'edit'))
  with check (private.has_access(wedding_id, 'budget', 'edit'));
create policy gifts_delete on public.gifts for delete to authenticated
  using (private.has_access(wedding_id, 'budget', 'edit'));
