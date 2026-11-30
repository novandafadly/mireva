-- Modul 1.3 (penutup): lampiran. Bucket privat `wedding-files`, kebijakan
-- Storage, dan tabel metadata. Lihat docs/SPEC.md bagian 4.1 dan 5.
--
-- Path objek: {wedding_id}/{modul}/{entity_id}/{nama_acak}
-- Izin diambil dari segmen pertama (wedding) dan kedua (modul).

-- ---------------------------------------------------------------------------
-- Bucket
-- ---------------------------------------------------------------------------
-- HTML dan SVG sengaja tidak diizinkan: keduanya bisa menjalankan skrip dari
-- origin API.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'wedding-files', 'wedding-files', false, 10485760,
  array[
    'application/pdf',
    'image/jpeg', 'image/png', 'image/webp', 'image/heic',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- Kebijakan Storage
-- ---------------------------------------------------------------------------
-- Izin atas objek berdasarkan path-nya. Nama yang bentuknya lain selalu
-- ditolak. CASE menjamin cast ke uuid hanya terjadi setelah bentuknya cocok.
create function private.storage_object_access(p_name text, p_level text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select case
    when p_name ~ ('^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
        || '(planning|budget|vendors|guests|invitation|event_day)/.+$')
      then private.has_access(split_part(p_name, '/', 1)::uuid, split_part(p_name, '/', 2), p_level)
    else false
  end;
$$;

-- Tanpa kebijakan update: objek tidak bisa ditimpa.
create policy wedding_files_select on storage.objects for select to authenticated
  using (bucket_id = 'wedding-files' and private.storage_object_access(name, 'view'));
create policy wedding_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'wedding-files' and private.storage_object_access(name, 'edit'));
create policy wedding_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'wedding-files' and private.storage_object_access(name, 'edit'));

-- ---------------------------------------------------------------------------
-- Metadata
-- ---------------------------------------------------------------------------
-- Modul pemilik lampiran. Jenis entitas baru (misalnya vendor di modul 1.5)
-- ditambahkan di sini, di constraint entity_type, dan di trigger pengecekan.
create function private.attachment_module(p_entity_type text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_entity_type when 'checklist_item' then 'planning' end;
$$;

create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  entity_type text not null check (entity_type in ('checklist_item')),
  entity_id uuid not null,
  bucket text not null default 'wedding-files' check (bucket = 'wedding-files'),
  path text not null unique,
  file_name text not null check (length(btrim(file_name)) between 1 and 200),
  -- Keduanya disalin dari objek Storage oleh trigger, bukan dari klien.
  mime_type text not null default '',
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  uploaded_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint attachments_path_matches check (
    starts_with(
      path,
      wedding_id::text || '/' || private.attachment_module(entity_type) || '/'
        || entity_id::text || '/'
    )
  )
);
create index attachments_entity_idx on public.attachments (wedding_id, entity_type, entity_id);

-- Entitas harus ada di wedding yang sama dan objeknya sudah terunggah.
create function private.attachments_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_metadata jsonb;
begin
  -- Trigger berjalan sebelum RLS. Tanpa pengecekan ini, pesan galat di bawah
  -- bisa dipakai orang luar untuk menebak keberadaan entitas atau objek.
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

create trigger attachments_check before insert on public.attachments
  for each row execute function private.attachments_check();

-- Metadata ikut hilang saat tugasnya dihapus. Objek Storage tidak boleh dihapus
-- lewat SQL, jadi aplikasi menghapusnya lewat Storage API.
create function private.checklist_items_drop_attachments()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.attachments a
  where a.wedding_id = old.wedding_id
    and a.entity_type = 'checklist_item'
    and a.entity_id = old.id;
  return old;
end;
$$;

create trigger checklist_items_drop_attachments after delete on public.checklist_items
  for each row execute function private.checklist_items_drop_attachments();

-- ---------------------------------------------------------------------------
-- Hak (D-026)
-- ---------------------------------------------------------------------------
revoke all on public.attachments from public, anon, authenticated;
-- Tanpa update: metadata tidak pernah diubah, hanya dibuat dan dihapus.
grant select, insert, delete on public.attachments to authenticated;

revoke all on function private.storage_object_access(text, text), private.attachment_module(text),
  private.attachments_check(), private.checklist_items_drop_attachments()
from public, anon, authenticated;
grant execute on function private.storage_object_access(text, text), private.attachment_module(text)
to authenticated;
grant execute on all functions in schema private to service_role;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.attachments enable row level security;

create policy attachments_select on public.attachments for select to authenticated
  using (private.has_access(wedding_id, private.attachment_module(entity_type), 'view'));
create policy attachments_insert on public.attachments for insert to authenticated
  with check (
    private.has_access(wedding_id, private.attachment_module(entity_type), 'edit')
    and uploaded_by = (select auth.uid())
  );
create policy attachments_delete on public.attachments for delete to authenticated
  using (private.has_access(wedding_id, private.attachment_module(entity_type), 'edit'));
