begin;
select plan(9);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_user('budi@example.com') as budi \gset
select tests.create_user('sari@example.com') as sari \gset
select tests.create_wedding(:'rina') as wedding \gset
select tests.create_wedding(:'sari', 'Sari & Adi') as other \gset
select tests.add_collaborator(:'wedding', :'budi', '{"invitation": "view"}');

insert into storage.objects (bucket_id, name)
values
  ('invitation-media', :'wedding' || '/cover.webp'),
  ('invitation-media', :'other' || '/cover.webp');

-- 1-4. Baca objek invitation-media dibatasi untuk anggota wedding.
select tests.login_anon();
select is(
  (select count(*) from storage.objects where bucket_id = 'invitation-media'),
  0::bigint,
  'anon tidak melihat objek invitation-media lewat API'
);

select tests.login(:'rina');
select is(
  (select count(*) from storage.objects
   where bucket_id = 'invitation-media' and name like :'wedding' || '/%'),
  1::bigint,
  'pemilik melihat objek wedding-nya'
);
select is(
  (select count(*) from storage.objects
   where bucket_id = 'invitation-media' and name like :'other' || '/%'),
  0::bigint,
  'pemilik tidak melihat objek wedding lain'
);

select tests.login(:'budi');
select is(
  (select count(*) from storage.objects where bucket_id = 'invitation-media'),
  1::bigint,
  'kolaborator modul invitation hanya melihat objek wedding-nya'
);

-- 5-9. audit_logs tetap append-only, kecuali pelepasan wedding_id oleh foreign key.
select tests.logout();
insert into public.audit_logs (wedding_id, actor_type, action, entity_type)
values (:'wedding', 'system', 'test.event', 'wedding');

select throws_ok(
  $$update public.audit_logs set action = 'diubah' where action = 'test.event'$$,
  '42501', 'audit_logs_append_only', 'mengubah baris audit_logs ditolak'
);
select throws_ok(
  $$delete from public.audit_logs where action = 'test.event'$$,
  '42501', 'audit_logs_append_only', 'menghapus baris audit_logs ditolak'
);
select throws_ok(
  $$update public.audit_logs set wedding_id = null, action = 'diubah' where action = 'test.event'$$,
  '42501', 'audit_logs_append_only', 'melepas wedding_id sambil mengubah kolom lain ditolak'
);

select lives_ok(
  format('delete from public.weddings where id = %L', :'wedding'),
  'wedding yang punya audit log bisa dihapus'
);
select is(
  (select count(*) from public.audit_logs where action = 'test.event' and wedding_id is null),
  1::bigint,
  'audit log tetap ada setelah wedding dihapus, tanpa wedding_id'
);

select * from finish();
rollback;
