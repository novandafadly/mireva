-- Phase 3.5 (M-23a, P3-3.5): album bersama dan ucapan terima kasih (F-22).
-- Tamu mengunggah tanpa akun lewat endpoint server yang memakai service role; semua
-- keputusan (persetujuan UU PDP, entitlement, kuota) diambil di fungsi database ini.
-- Foto baru berstatus `pending` dan tidak tampil publik sebelum disetujui pemilik.
-- Lihat docs/plan/05 §7.

create table public.album_photos (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  path text not null unique check (length(path) <= 300),
  uploader_name text not null default '' check (length(uploader_name) <= 60),
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  size_bytes integer not null check (size_bytes between 1 and 8388608),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  -- Persetujuan UU PDP: wajib true, tidak ada nilai bawaan.
  consent_given boolean not null check (consent_given),
  consent_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint album_photos_path_scope check (path like wedding_id::text || '/album/%')
);
create index album_photos_wedding_idx on public.album_photos (wedding_id, status, created_at desc);

create table public.thank_you_messages (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  guest_id uuid,
  recipient_name text not null check (length(btrim(recipient_name)) between 1 and 120),
  message text not null check (length(btrim(message)) between 1 and 1000),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint thank_you_guest_fkey foreign key (guest_id, wedding_id)
    references public.guests (id, wedding_id) on delete set null (guest_id)
);
create index thank_you_messages_wedding_idx on public.thank_you_messages (wedding_id, created_at);
create trigger thank_you_messages_set_updated_at before update on public.thank_you_messages
  for each row execute function private.set_updated_at();

alter table public.album_photos enable row level security;
alter table public.thank_you_messages enable row level security;
revoke all on public.album_photos, public.thank_you_messages from public, anon, authenticated;
-- Tidak ada insert untuk authenticated pada album_photos: hanya lewat rpc_reserve_album_photo.
grant select, update, delete on public.album_photos to authenticated;
grant select, insert, update, delete on public.thank_you_messages to authenticated;

create policy album_photos_select on public.album_photos for select to authenticated
  using (private.has_access(wedding_id, 'album', 'view'));
create policy album_photos_update on public.album_photos for update to authenticated
  using (private.has_access(wedding_id, 'album', 'edit'))
  with check (private.has_access(wedding_id, 'album', 'edit'));
create policy album_photos_delete on public.album_photos for delete to authenticated
  using (private.has_access(wedding_id, 'album', 'edit'));

create policy thank_you_select on public.thank_you_messages for select to authenticated
  using (private.has_access(wedding_id, 'album', 'view'));
create policy thank_you_insert on public.thank_you_messages for insert to authenticated
  with check (private.has_access(wedding_id, 'album', 'edit'));
create policy thank_you_update on public.thank_you_messages for update to authenticated
  using (private.has_access(wedding_id, 'album', 'edit'))
  with check (private.has_access(wedding_id, 'album', 'edit'));
create policy thank_you_delete on public.thank_you_messages for delete to authenticated
  using (private.has_access(wedding_id, 'album', 'edit'));

-- Pemilik hanya boleh mengubah status; kolom lain (path, persetujuan) tidak boleh diubah klien.
create function private.album_photos_update_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id
     or new.wedding_id is distinct from old.wedding_id
     or new.path is distinct from old.path
     or new.uploader_name is distinct from old.uploader_name
     or new.mime_type is distinct from old.mime_type
     or new.size_bytes is distinct from old.size_bytes
     or new.consent_given is distinct from old.consent_given
     or new.consent_at is distinct from old.consent_at
     or new.created_at is distinct from old.created_at then
    raise exception 'album_photo_immutable' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger album_photos_update_guard before update on public.album_photos
  for each row execute function private.album_photos_update_guard();

-- ---------------------------------------------------------------------------
-- Reservasi unggahan tamu. Mengembalikan path objek untuk signed upload URL.
-- Kuota dihitung dari foto yang belum ditolak (pending + approved).
-- ---------------------------------------------------------------------------
create function private.reserve_album_photo(
  p_slug text,
  p_uploader_name text,
  p_mime_type text,
  p_size_bytes integer,
  p_consent boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_wedding_id uuid;
  v_limits jsonb;
  v_max_photos integer;
  v_max_bytes bigint;
  v_count integer;
  v_bytes bigint;
  v_id uuid := gen_random_uuid();
  v_ext text;
  v_path text;
begin
  if p_consent is distinct from true then
    raise exception 'consent_required' using errcode = '22023';
  end if;
  if p_mime_type not in ('image/jpeg', 'image/png', 'image/webp')
     or p_size_bytes is null or p_size_bytes < 1 or p_size_bytes > 8388608 then
    raise exception 'invalid_file' using errcode = '22023';
  end if;
  if length(coalesce(p_uploader_name, '')) > 60 then
    raise exception 'invalid_name' using errcode = '22023';
  end if;

  select w.id, w.limits into v_wedding_id, v_limits
  from public.invitations inv
  join public.weddings w on w.id = inv.wedding_id
  where lower(inv.slug::text) = lower(btrim(coalesce(p_slug, '')))
    and inv.status = 'published'
    and w.status = 'active';
  if v_wedding_id is null then
    raise exception 'album_unavailable' using errcode = 'P0002';
  end if;
  if (v_limits -> 'album.enabled') is distinct from 'true'::jsonb then
    raise exception 'album_not_enabled' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('album_photos:' || v_wedding_id::text));
  v_max_photos := coalesce((v_limits ->> 'album.max_photos')::integer, 0);
  v_max_bytes := coalesce((v_limits ->> 'album.max_storage_mb')::bigint, 0) * 1048576;
  select count(*), coalesce(sum(size_bytes), 0) into v_count, v_bytes
  from public.album_photos
  where wedding_id = v_wedding_id and status <> 'rejected';
  if v_count >= v_max_photos or v_bytes + p_size_bytes > v_max_bytes then
    raise exception 'album_quota_exceeded' using errcode = '53400';
  end if;

  v_ext := case p_mime_type when 'image/png' then 'png' when 'image/webp' then 'webp' else 'jpg' end;
  v_path := v_wedding_id::text || '/album/' || v_id::text || '.' || v_ext;
  insert into public.album_photos
    (id, wedding_id, path, uploader_name, mime_type, size_bytes, consent_given, consent_at)
  values
    (v_id, v_wedding_id, v_path, btrim(coalesce(p_uploader_name, '')), p_mime_type, p_size_bytes, true, now());

  return jsonb_build_object('photo_id', v_id, 'wedding_id', v_wedding_id, 'path', v_path);
end;
$$;

create function public.rpc_reserve_album_photo(
  p_slug text,
  p_uploader_name text,
  p_mime_type text,
  p_size_bytes integer,
  p_consent boolean
)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select private.reserve_album_photo(p_slug, p_uploader_name, p_mime_type, p_size_bytes, p_consent);
$$;

-- Galeri publik: hanya foto berstatus approved pada undangan terbit dan wedding aktif.
create function private.public_album(p_slug text)
returns table (path text, uploader_name text, display_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.path, p.uploader_name, w.display_name
  from public.invitations inv
  join public.weddings w on w.id = inv.wedding_id
  join public.album_photos p on p.wedding_id = w.id
  where lower(inv.slug::text) = lower(btrim(coalesce(p_slug, '')))
    and inv.status = 'published'
    and w.status = 'active'
    and (w.limits -> 'album.enabled') = 'true'::jsonb
    and p.status = 'approved'
  order by p.created_at
  limit 200;
$$;

create function public.rpc_public_album(p_slug text)
returns table (path text, uploader_name text, display_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select * from private.public_album(p_slug);
$$;

revoke all on function
  private.reserve_album_photo(text, text, text, integer, boolean),
  public.rpc_reserve_album_photo(text, text, text, integer, boolean),
  private.public_album(text),
  public.rpc_public_album(text)
from public, anon, authenticated;
grant execute on function
  private.reserve_album_photo(text, text, text, integer, boolean),
  public.rpc_reserve_album_photo(text, text, text, integer, boolean),
  private.public_album(text),
  public.rpc_public_album(text)
to service_role;
