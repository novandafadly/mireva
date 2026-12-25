-- Akses baca objek undangan hanya untuk anggota wedding; tampilan publik tetap lewat URL publik bucket.
drop policy invitation_media_select on storage.objects;
create policy invitation_media_select on storage.objects for select to authenticated
  using (bucket_id = 'invitation-media' and private.invitation_media_access(name, 'view'));

-- Izinkan hanya pelepasan wedding_id oleh foreign key on delete set null; perubahan lain tetap ditolak.
create or replace function private.audit_logs_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
    and old.wedding_id is not null
    and new.wedding_id is null
    and to_jsonb(new) - 'wedding_id' = to_jsonb(old) - 'wedding_id'
  then
    return new;
  end if;
  raise exception 'audit_logs_append_only' using errcode = '42501';
end;
$$;
