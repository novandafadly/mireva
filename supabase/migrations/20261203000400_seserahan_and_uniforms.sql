-- Phase 3.2 (M-21, P3-3.2): seserahan dan seragam (F-19).
-- Kedua tabel memakai izin modul `seserahan` (pemetaan DG-15). Menautkan item ke
-- anggaran butuh izin ganda: seserahan:edit DAN budget:edit.
-- Foto disimpan di bucket `wedding-files` folder `seserahan` (izin diatur M-19).
-- Lihat docs/plan/05 §4.

create table public.seserahan_items (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 120),
  notes text not null default '' check (length(notes) <= 500),
  quantity integer not null default 1 check (quantity between 1 and 999),
  estimated_amount bigint not null default 0 check (estimated_amount >= 0),
  status text not null default 'planned' check (status in ('planned', 'bought', 'packed', 'handed')),
  budget_item_id uuid,
  photo_path text unique check (photo_path is null or length(photo_path) <= 300),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, wedding_id),
  constraint seserahan_items_budget_fkey foreign key (budget_item_id, wedding_id)
    references public.budget_items (id, wedding_id) on delete set null (budget_item_id),
  constraint seserahan_items_photo_scope check (
    photo_path is null or photo_path like wedding_id::text || '/seserahan/%'
  )
);
create index seserahan_items_wedding_idx on public.seserahan_items (wedding_id, sort_order, created_at);
create index seserahan_items_budget_idx on public.seserahan_items (budget_item_id)
  where budget_item_id is not null;
create trigger seserahan_items_set_updated_at before update on public.seserahan_items
  for each row execute function private.set_updated_at();

create table public.uniform_people (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 120),
  role text not null default '' check (length(role) <= 80),
  size text not null default '' check (length(size) <= 20),
  color text not null default '' check (length(color) <= 40),
  notes text not null default '' check (length(notes) <= 500),
  status text not null default 'pending' check (status in ('pending', 'measured', 'ready', 'delivered')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index uniform_people_wedding_idx on public.uniform_people (wedding_id, sort_order, created_at);
create trigger uniform_people_set_updated_at before update on public.uniform_people
  for each row execute function private.set_updated_at();

-- Batas per wedding: mencegah penyalahgunaan.
create function private.seserahan_limits_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  perform pg_advisory_xact_lock(hashtext(tg_table_name || ':' || new.wedding_id::text));
  if tg_table_name = 'seserahan_items' then
    select count(*) into v_count from public.seserahan_items where wedding_id = new.wedding_id;
    if v_count >= 200 then raise exception 'seserahan_item_limit'; end if;
  else
    select count(*) into v_count from public.uniform_people where wedding_id = new.wedding_id;
    if v_count >= 300 then raise exception 'uniform_person_limit'; end if;
  end if;
  return new;
end;
$$;
create trigger seserahan_items_guard before insert on public.seserahan_items
  for each row execute function private.seserahan_limits_guard();
create trigger uniform_people_guard before insert on public.uniform_people
  for each row execute function private.seserahan_limits_guard();

alter table public.seserahan_items enable row level security;
alter table public.uniform_people enable row level security;
revoke all on public.seserahan_items, public.uniform_people from public, anon, authenticated;
grant select, insert, update, delete on public.seserahan_items, public.uniform_people to authenticated;

create policy seserahan_items_select on public.seserahan_items for select to authenticated
  using (private.has_access(wedding_id, 'seserahan', 'view'));
create policy seserahan_items_insert on public.seserahan_items for insert to authenticated
  with check (private.has_access(wedding_id, 'seserahan', 'edit'));
create policy seserahan_items_update on public.seserahan_items for update to authenticated
  using (private.has_access(wedding_id, 'seserahan', 'edit'))
  with check (private.has_access(wedding_id, 'seserahan', 'edit'));
create policy seserahan_items_delete on public.seserahan_items for delete to authenticated
  using (private.has_access(wedding_id, 'seserahan', 'edit'));

create policy uniform_people_select on public.uniform_people for select to authenticated
  using (private.has_access(wedding_id, 'seserahan', 'view'));
create policy uniform_people_insert on public.uniform_people for insert to authenticated
  with check (private.has_access(wedding_id, 'seserahan', 'edit'));
create policy uniform_people_update on public.uniform_people for update to authenticated
  using (private.has_access(wedding_id, 'seserahan', 'edit'))
  with check (private.has_access(wedding_id, 'seserahan', 'edit'));
create policy uniform_people_delete on public.uniform_people for delete to authenticated
  using (private.has_access(wedding_id, 'seserahan', 'edit'));

-- RBAC ganda: membuat atau mengubah tautan anggaran butuh budget:edit selain
-- seserahan:edit. Mengubah kolom lain pada item yang sudah bertaut tidak butuh budget:edit,
-- dan melepas tautan (null) cukup dengan seserahan:edit.
create function private.seserahan_budget_link_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.budget_item_id is not null
     and (tg_op = 'INSERT' or new.budget_item_id is distinct from old.budget_item_id)
     and not private.has_access(new.wedding_id, 'budget', 'edit') then
    raise exception 'budget_edit_required' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger seserahan_items_budget_guard before insert or update on public.seserahan_items
  for each row execute function private.seserahan_budget_link_guard();
