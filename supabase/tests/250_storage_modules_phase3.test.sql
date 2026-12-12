begin;
select plan(14);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_user('mood@example.com') as moody \gset
select tests.create_user('view@example.com') as viewer \gset
select tests.create_user('luar@example.com') as luar \gset
select tests.create_wedding(:'rina') as wedding \gset
select tests.create_wedding(:'luar', 'Wedding Lain') as other_wedding \gset
select tests.add_collaborator(:'wedding', :'moody', '{"moodboard": "edit"}');
select tests.add_collaborator(:'wedding', :'viewer', '{"moodboard": "view", "seserahan": "view", "album": "view"}');

select :'wedding' || '/moodboard/' || gen_random_uuid() || '/a.jpg' as p_mood \gset
select :'wedding' || '/seserahan/' || gen_random_uuid() || '/a.jpg' as p_ses \gset
select :'wedding' || '/album/' || gen_random_uuid() || '/a.jpg' as p_album \gset
select :'wedding' || '/asisten/' || gen_random_uuid() || '/a.jpg' as p_unknown \gset

-- fungsi akses berbasis path
select is(private.storage_object_access(:'p_mood', 'view'), false, 'tanpa sesi: moodboard ditolak');

select tests.login(:'rina');
select ok(private.storage_object_access(:'p_mood', 'edit'), 'owner: moodboard diizinkan');
select ok(private.storage_object_access(:'p_ses', 'edit'), 'owner: seserahan diizinkan');
select ok(private.storage_object_access(:'p_album', 'edit'), 'owner: album diizinkan');
select ok(not private.storage_object_access(:'p_unknown', 'view'), 'modul tak dikenal ditolak');

select tests.login(:'moody');
select ok(private.storage_object_access(:'p_mood', 'edit'), 'izin moodboard:edit boleh tulis moodboard');
select ok(not private.storage_object_access(:'p_ses', 'view'), 'izin moodboard tidak membuka seserahan');
select ok(not private.storage_object_access(:'p_album', 'view'), 'izin moodboard tidak membuka album');

select tests.login(:'viewer');
select ok(private.storage_object_access(:'p_ses', 'view'), 'view seserahan boleh baca');
select ok(not private.storage_object_access(:'p_ses', 'edit'), 'view seserahan tidak boleh tulis');

select tests.login(:'luar');
select ok(
  not private.storage_object_access(:'p_mood', 'view')
  and not private.storage_object_access(:'p_ses', 'view')
  and not private.storage_object_access(:'p_album', 'view'),
  'tenant lain tidak punya akses ke modul baru'
);

-- GC objek yatim hanya menyentuh folder modul yang memakai tabel `attachments`.
-- Foto moodboard/seserahan/album dikelola tabel modulnya sendiri; jangan dihapus GC.
select tests.logout();
insert into storage.buckets (id, name) values ('wedding-files', 'wedding-files') on conflict do nothing;
insert into storage.objects (bucket_id, name, created_at) values
  ('wedding-files', :'p_mood', now() - interval '3 hours'),
  ('wedding-files', :'p_ses', now() - interval '3 hours'),
  ('wedding-files', :'p_album', now() - interval '3 hours'),
  ('wedding-files', :'wedding' || '/planning/' || gen_random_uuid() || '/yatim.pdf', now() - interval '3 hours');

select is(
  (select count(*)::int from private.list_orphan_wedding_files(60, 1000)
    where path in (:'p_mood', :'p_ses', :'p_album')),
  0, 'GC tidak menganggap foto moodboard/seserahan/album sebagai yatim'
);
select is(
  (select count(*)::int from private.list_orphan_wedding_files(60, 1000) where path like '%/yatim.pdf'),
  1, 'GC tetap menemukan lampiran planning yang yatim'
);
select is(
  (select count(*)::int from private.list_orphan_wedding_files(60, 1000)
    where path !~ '/(planning|budget|vendors|guests|invitation|event_day)/'),
  0, 'GC hanya mengembalikan folder modul berbasis attachments'
);

select * from finish();
rollback;
