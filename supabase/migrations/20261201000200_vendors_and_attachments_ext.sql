-- Modul 1.5 (M-08): tabel vendors & vendor_offers, kolom vendor_id pada
-- budget_items & payments, serta perluasan attachments untuk entity_type = 'vendor'.
-- Lihat docs/SPEC.md bagian 4.1 dan docs/plan/03-phase-1-mvp-completion.md §3.

-- ---------------------------------------------------------------------------
-- Vendor
-- ---------------------------------------------------------------------------
create table public.vendors (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  category_id uuid not null,
  name text not null check (length(btrim(name)) between 1 and 120),
  contact_name text not null default '' check (length(contact_name) <= 120),
  phone text not null default '' check (length(phone) <= 40),
  email text not null default '' check (length(email) <= 160),
  instagram text not null default '' check (length(instagram) <= 80),
  website text not null default '' check (length(website) <= 300),
  status text not null default 'survey'
    check (status in ('survey', 'negotiation', 'dp', 'paid', 'cancelled')),
  notes text not null default '' check (length(notes) <= 2000),
  rating smallint check (rating is null or rating between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, wedding_id),
  constraint vendors_category_fkey
    foreign key (category_id, wedding_id)
    references public.budget_categories (id, wedding_id)
    on delete restrict
);

create index vendors_wedding_idx on public.vendors (wedding_id, category_id, status);

create trigger vendors_set_updated_at before update on public.vendors
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Penawaran vendor
-- ---------------------------------------------------------------------------
create table public.vendor_offers (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  vendor_id uuid not null,
  package_name text not null check (length(btrim(package_name)) between 1 and 120),
  price bigint not null default 0 check (price >= 0 and price <= 1000000000000),
  inclusions text not null default '' check (length(inclusions) <= 4000),
  notes text not null default '' check (length(notes) <= 2000),
  is_selected boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, wedding_id),
  constraint vendor_offers_vendor_fkey
    foreign key (vendor_id, wedding_id)
    references public.vendors (id, wedding_id)
    on delete cascade
);

create index vendor_offers_vendor_idx on public.vendor_offers (wedding_id, vendor_id);
create unique index vendor_offers_one_selected_idx
  on public.vendor_offers (vendor_id)
  where is_selected;

create trigger vendor_offers_set_updated_at before update on public.vendor_offers
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Tautan vendor pada budget_items dan payments
-- ---------------------------------------------------------------------------
alter table public.budget_items
  add column vendor_id uuid,
  add constraint budget_items_vendor_fkey
    foreign key (vendor_id, wedding_id)
    references public.vendors (id, wedding_id)
    on delete set null (vendor_id);

create index budget_items_vendor_idx
  on public.budget_items (wedding_id, vendor_id)
  where vendor_id is not null;

alter table public.payments
  add column vendor_id uuid,
  add constraint payments_vendor_fkey
    foreign key (vendor_id, wedding_id)
    references public.vendors (id, wedding_id)
    on delete set null (vendor_id);

create index payments_vendor_idx
  on public.payments (wedding_id, vendor_id)
  where vendor_id is not null;

-- ---------------------------------------------------------------------------
-- Perluasan lampiran untuk entity_type = 'vendor'
-- ---------------------------------------------------------------------------
alter table public.attachments
  drop constraint attachments_entity_type_check,
  add constraint attachments_entity_type_check
    check (entity_type in ('checklist_item', 'vendor'));

create or replace function private.attachment_module(p_entity_type text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_entity_type
    when 'checklist_item' then 'planning'
    when 'vendor' then 'vendors'
  end;
$$;

create or replace function private.attachments_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_metadata jsonb;
begin
  if (select auth.uid()) is not null and not private.has_access(
    new.wedding_id, private.attachment_module(new.entity_type), 'edit'
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if new.entity_type = 'checklist_item' and not exists (
    select 1 from public.checklist_items c
    where c.id = new.entity_id and c.wedding_id = new.wedding_id
    for share
  ) then
    raise exception 'attachment_entity_not_found' using errcode = '23503';
  elsif new.entity_type = 'vendor' and not exists (
    select 1 from public.vendors v
    where v.id = new.entity_id and v.wedding_id = new.wedding_id
    for share
  ) then
    raise exception 'attachment_entity_not_found' using errcode = '23503';
  end if;

  select o.metadata into v_metadata
  from storage.objects o
  where o.bucket_id = new.bucket and o.name = new.path;
  if not found then
    raise exception 'attachment_object_not_found' using errcode = '23503';
  end if;

  new.mime_type := coalesce(v_metadata ->> 'mimetype', '');
  new.size_bytes := coalesce((v_metadata ->> 'size')::bigint, 0);
  return new;
end;
$$;

create function private.vendors_drop_attachments()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.attachments a
  where a.wedding_id = old.wedding_id
    and a.entity_type = 'vendor'
    and a.entity_id = old.id;
  return old;
end;
$$;

create trigger vendors_drop_attachments after delete on public.vendors
  for each row execute function private.vendors_drop_attachments();

-- ---------------------------------------------------------------------------
-- Hak (D-026)
-- ---------------------------------------------------------------------------
revoke all on public.vendors, public.vendor_offers from public, anon, authenticated;
grant select, insert, update, delete on public.vendors, public.vendor_offers to authenticated;

revoke all on function private.vendors_drop_attachments() from public, anon, authenticated;
grant execute on all functions in schema private to service_role;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.vendors enable row level security;
alter table public.vendor_offers enable row level security;

-- Kolaborator modul vendor perlu membaca nama kategori anggaran (tanpa nominal).
drop policy budget_categories_select on public.budget_categories;
create policy budget_categories_select on public.budget_categories for select to authenticated
  using (
    private.has_access(wedding_id, 'budget', 'view')
    or private.has_access(wedding_id, 'vendors', 'view')
  );

create policy vendors_select on public.vendors for select to authenticated
  using (private.has_access(wedding_id, 'vendors', 'view'));
create policy vendors_insert on public.vendors for insert to authenticated
  with check (private.has_access(wedding_id, 'vendors', 'edit'));
create policy vendors_update on public.vendors for update to authenticated
  using (private.has_access(wedding_id, 'vendors', 'edit'))
  with check (private.has_access(wedding_id, 'vendors', 'edit'));
create policy vendors_delete on public.vendors for delete to authenticated
  using (private.has_access(wedding_id, 'vendors', 'edit'));

create policy vendor_offers_select on public.vendor_offers for select to authenticated
  using (private.has_access(wedding_id, 'vendors', 'view'));
create policy vendor_offers_insert on public.vendor_offers for insert to authenticated
  with check (private.has_access(wedding_id, 'vendors', 'edit'));
create policy vendor_offers_update on public.vendor_offers for update to authenticated
  using (private.has_access(wedding_id, 'vendors', 'edit'))
  with check (private.has_access(wedding_id, 'vendors', 'edit'));
create policy vendor_offers_delete on public.vendor_offers for delete to authenticated
  using (private.has_access(wedding_id, 'vendors', 'edit'));
