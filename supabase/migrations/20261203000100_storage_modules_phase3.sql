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
