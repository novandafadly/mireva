-- Phase 3 / M-19 (P3-3.0): perluas izin path Storage ke modul Phase 3.
-- Folder baru di bucket `wedding-files`: moodboard, seserahan, album (mengikuti
-- key izin yang sudah ada di private.valid_permissions; DG-15 memetakan seragam
-- ke `seserahan` dan terima-kasih ke `album`). Lihat docs/plan/05 §2.

create or replace function private.storage_object_access(p_name text, p_level text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select case
    when p_name ~ ('^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
        || '(planning|budget|vendors|guests|invitation|event_day|registry|seserahan|moodboard|album)/.+$')
      then private.has_access(split_part(p_name, '/', 1)::uuid, split_part(p_name, '/', 2), p_level)
    else false
  end;
$$;

-- GC objek yatim hanya boleh menyentuh folder modul yang metadatanya ada di
-- `attachments`. Folder registry/seserahan/moodboard/album dikelola tabel modul
-- masing-masing; tanpa filter ini foto yang sah akan terhapus setelah 60 menit.
create or replace function private.list_orphan_wedding_files(
  p_older_than_minutes integer default 60,
  p_limit integer default 200
)
returns table (
  bucket_id text,
  path text
)
language sql
security definer
set search_path = ''
as $$
  select o.bucket_id, o.name as path
  from storage.objects o
  where o.bucket_id = 'wedding-files'
    and o.created_at < now() - make_interval(mins => greatest(p_older_than_minutes, 1))
    and o.name ~ ('^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
      || '(planning|budget|vendors|guests|invitation|event_day)/')
    and not exists (
      select 1
      from public.attachments a
      where a.bucket = o.bucket_id
        and a.path = o.name
    )
  order by o.created_at asc
  limit least(greatest(p_limit, 1), 1000);
$$;
