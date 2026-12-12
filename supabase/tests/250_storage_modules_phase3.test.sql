begin;
select plan(11);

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

select * from finish();
rollback;
