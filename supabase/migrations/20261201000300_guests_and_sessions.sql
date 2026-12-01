-- Modul 1.6 (M-09): ekstensi pg_trgm, guest_groups, guests, guest_sessions,
-- trigger normalisasi & batas guests.max (kecuali walk_in), serta view dasar guest_status.
-- Lihat docs/SPEC.md bagian 4.1 dan docs/plan/03-phase-1-mvp-completion.md §4.

create extension if not exists pg_trgm with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Helper token 128-bit & normalisasi
-- ---------------------------------------------------------------------------
create function private.random_token_128()
returns text
language sql
volatile
set search_path = ''
as $$
  select rtrim(
    translate(encode(extensions.gen_random_bytes(16), 'base64'), '+/', '-_'),
    '='
  );
$$;

create function private.normalize_guest_name(p_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g'));
$$;

create function private.normalize_guest_phone(p_phone text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_raw text;
  v_has_plus boolean;
  v_digits text;
begin
  v_raw := btrim(coalesce(p_phone, ''));
  if v_raw = '' then
    return null;
  end if;

  v_has_plus := left(v_raw, 1) = '+';
  v_digits := regexp_replace(v_raw, '[^0-9]', '', 'g');
  if v_digits = '' then
    return null;
  end if;

  -- Typo umum Indonesia: +6208... atau 6208... -> +628...
  if left(v_digits, 3) = '620' and length(v_digits) >= 10 then
    return '+62' || substr(v_digits, 4);
  end if;

  -- Format lokal 08... -> +628...
  if not v_has_plus and left(v_digits, 1) = '0' then
    return '+62' || substr(v_digits, 2);
  end if;

  -- Format 62... tanpa '+' -> +62...
  if left(v_digits, 2) = '62' then
    return '+' || v_digits;
  end if;

  -- Nomor HP Indonesia yang kehilangan nol depan saat impor Excel (8xxxxxxxxx)
  if not v_has_plus and left(v_digits, 1) = '8' and length(v_digits) between 9 and 13 then
    return '+62' || v_digits;
  end if;

  -- Nomor internasional atau format angka lain
  if v_has_plus then
    return '+' || v_digits;
  end if;
  return v_digits;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grup tamu
-- ---------------------------------------------------------------------------
create table public.guest_groups (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, wedding_id)
);

create unique index guest_groups_name_idx
  on public.guest_groups (wedding_id, lower(btrim(name)));

create trigger guest_groups_set_updated_at before update on public.guest_groups
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Tamu
-- ---------------------------------------------------------------------------
create table public.guests (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 120),
  name_normalized text not null default '',
  phone text check (phone is null or length(btrim(phone)) between 1 and 40),
  phone_normalized text,
  group_id uuid,
  category text not null default 'regular' check (category in ('vip', 'family', 'regular')),
  side text not null default 'both' check (side in ('groom', 'bride', 'both')),
  pax_quota integer not null default 1 check (pax_quota between 1 and 50),
  notes text not null default '' check (length(notes) <= 500),
  invite_token text not null unique default private.random_token_128()
    check (length(invite_token) >= 22),
  qr_token text not null unique default private.random_token_128()
    check (length(qr_token) >= 22),
  source text not null default 'manual' check (source in ('manual', 'import', 'walk_in')),
  sent_at timestamptz,
  opened_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, wedding_id),
  constraint guests_distinct_tokens check (invite_token <> qr_token),
  constraint guests_group_fkey
    foreign key (group_id, wedding_id)
    references public.guest_groups (id, wedding_id)
    on delete set null (group_id)
);

create index guests_dedupe_idx on public.guests (wedding_id, name_normalized, phone_normalized);
create index guests_group_idx on public.guests (wedding_id, group_id);
create index guests_side_idx on public.guests (wedding_id, side);
create index guests_name_trgm_idx on public.guests using gin (name_normalized extensions.gin_trgm_ops);

create function private.guests_normalize()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.name := btrim(new.name);
  new.name_normalized := private.normalize_guest_name(new.name);
  if new.phone is not null and btrim(new.phone) = '' then
    new.phone := null;
  elsif new.phone is not null then
    new.phone := btrim(new.phone);
  end if;
  new.phone_normalized := private.normalize_guest_phone(new.phone);
  return new;
end;
$$;

create function private.guests_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_limit integer;
begin
  -- Tamu walk-in hari H dikecualikan agar check-in tidak pernah terhambat.
  if new.source = 'walk_in' then
    return new;
  end if;

  perform 1 from public.weddings w where w.id = new.wedding_id for update;
  v_limit := private.wedding_limit(new.wedding_id, 'guests.max');
  if v_limit is null then
    return new;
  end if;

  select count(*) into v_count
  from public.guests g
  where g.wedding_id = new.wedding_id
    and g.source <> 'walk_in';

  if v_count >= v_limit then
    raise exception 'limit_exceeded:guests.max' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

create trigger guests_normalize before insert or update on public.guests
  for each row execute function private.guests_normalize();
create trigger guests_limit before insert on public.guests
  for each row execute function private.guests_limit();
create trigger guests_set_updated_at before update on public.guests
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Tautan tamu ke sesi acara
-- ---------------------------------------------------------------------------
create table public.guest_sessions (
  guest_id uuid not null,
  event_session_id uuid not null,
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (guest_id, event_session_id),
  constraint guest_sessions_guest_fkey
    foreign key (guest_id, wedding_id)
    references public.guests (id, wedding_id)
    on delete cascade,
  constraint guest_sessions_session_fkey
    foreign key (event_session_id, wedding_id)
    references public.event_sessions (id, wedding_id)
    on delete cascade
);

create index guest_sessions_wedding_session_idx
  on public.guest_sessions (wedding_id, event_session_id);

-- ---------------------------------------------------------------------------
-- View dasar guest_status (akan diperluas di M-11 RSVP dan M-12 Check-in)
-- ---------------------------------------------------------------------------
create or replace view public.guest_status
with (security_invoker = true) as
select
  g.id as guest_id,
  g.wedding_id,
  case
    when g.opened_at is not null then 'opened'
    when g.sent_at is not null then 'sent'
    else 'not_sent'
  end as status
from public.guests g;

-- ---------------------------------------------------------------------------
-- Hak (D-026)
-- ---------------------------------------------------------------------------
revoke all on public.guest_groups, public.guests, public.guest_sessions, public.guest_status
  from public, anon, authenticated;
grant select, insert, update, delete on public.guest_groups, public.guests to authenticated;
grant select, insert, delete on public.guest_sessions to authenticated;
grant select on public.guest_status to authenticated;

revoke all on function private.random_token_128(), private.normalize_guest_name(text),
  private.normalize_guest_phone(text), private.guests_normalize(), private.guests_limit()
  from public, anon, authenticated;
-- Default kolom invite_token/qr_token & trigger invoker berjalan di konteks pemanggil.
grant execute on function private.random_token_128(), private.normalize_guest_name(text),
  private.normalize_guest_phone(text)
  to authenticated;
grant execute on all functions in schema private to service_role;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.guest_groups enable row level security;
alter table public.guests enable row level security;
alter table public.guest_sessions enable row level security;

create policy guest_groups_select on public.guest_groups for select to authenticated
  using (private.has_access(wedding_id, 'guests', 'view'));
create policy guest_groups_insert on public.guest_groups for insert to authenticated
  with check (private.has_access(wedding_id, 'guests', 'edit'));
create policy guest_groups_update on public.guest_groups for update to authenticated
  using (private.has_access(wedding_id, 'guests', 'edit'))
  with check (private.has_access(wedding_id, 'guests', 'edit'));
create policy guest_groups_delete on public.guest_groups for delete to authenticated
  using (private.has_access(wedding_id, 'guests', 'edit'));

create policy guests_select on public.guests for select to authenticated
  using (private.has_access(wedding_id, 'guests', 'view'));
create policy guests_insert on public.guests for insert to authenticated
  with check (private.has_access(wedding_id, 'guests', 'edit'));
create policy guests_update on public.guests for update to authenticated
  using (private.has_access(wedding_id, 'guests', 'edit'))
  with check (private.has_access(wedding_id, 'guests', 'edit'));
create policy guests_delete on public.guests for delete to authenticated
  using (private.has_access(wedding_id, 'guests', 'edit'));

create policy guest_sessions_select on public.guest_sessions for select to authenticated
  using (private.has_access(wedding_id, 'guests', 'view'));
create policy guest_sessions_insert on public.guest_sessions for insert to authenticated
  with check (private.has_access(wedding_id, 'guests', 'edit'));
create policy guest_sessions_delete on public.guest_sessions for delete to authenticated
  using (private.has_access(wedding_id, 'guests', 'edit'));
