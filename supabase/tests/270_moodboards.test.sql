begin;
select plan(19);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_user('mood@example.com') as moody \gset
select tests.create_user('both@example.com') as both_user \gset
select tests.create_user('view@example.com') as viewer \gset
select tests.create_user('luar@example.com') as luar \gset
select tests.create_wedding(:'rina') as wedding \gset
select tests.create_wedding(:'luar', 'Wedding Lain') as other_wedding \gset
select tests.add_collaborator(:'wedding', :'moody', '{"moodboard": "edit"}');
select tests.add_collaborator(:'wedding', :'both_user', '{"moodboard": "edit", "invitation": "edit"}');
select tests.add_collaborator(:'wedding', :'viewer', '{"moodboard": "view"}');

insert into public.invitations (wedding_id, slug) values (:'wedding', 'rina-dan-budi');

select tests.login(:'moody');
insert into public.moodboards (wedding_id, title) values (:'wedding', 'Taman Pagi') returning id as board \gset
select ok(true, 'moodboard:edit boleh membuat papan');
insert into public.moodboard_images (wedding_id, moodboard_id, path, palette)
values (:'wedding', :'board', :'wedding' || '/moodboard/' || :'board' || '/a.jpg', '["#112233"]')
returning id as image \gset
select ok(true, 'moodboard:edit boleh menambah gambar');

select throws_ok(
  format($$insert into public.moodboard_images (wedding_id, moodboard_id, path)
           values (%L, %L, %L)$$, :'wedding', :'board', :'other_wedding' || '/moodboard/x/a.jpg'),
  '23514', null, 'path gambar harus di folder wedding dan modul moodboard');
select throws_ok(
  format($$insert into public.moodboard_images (wedding_id, moodboard_id, path, palette)
           values (%L, %L, %L, '["red"]')$$, :'wedding', :'board', :'wedding' || '/moodboard/' || :'board' || '/b.jpg'),
  '23514', null, 'palet hanya berisi hex #rrggbb');
select throws_ok(
  format($$insert into public.moodboard_images (wedding_id, moodboard_id, path)
           values (%L, %L, %L)$$, :'other_wedding', :'board', :'other_wedding' || '/moodboard/' || :'board' || '/c.jpg'),
  '42501', null, 'menulis ke wedding lain ditolak RLS (bukan FK)');

-- Menerapkan palet: butuh moodboard:edit DAN invitation:edit
select throws_ok(
  format($$select public.rpc_apply_moodboard_theme(%L, '{"accent":"#112233","accentSoft":"#eef1f5","pageBg":"#f8f9fb"}')$$, :'wedding'),
  '42501', 'invitation_edit_required', 'hanya moodboard:edit tidak cukup untuk menerapkan tema');

select tests.login(:'both_user');
select lives_ok(
  format($$select public.rpc_apply_moodboard_theme(%L, '{"accent":"#112233","accentSoft":"#eef1f5","pageBg":"#f8f9fb"}')$$, :'wedding'),
  'moodboard:edit + invitation:edit boleh menerapkan tema');
select is((select theme ->> 'accent' from public.invitations where wedding_id = :'wedding'), '#112233',
  'tema tersimpan di invitations.theme');
select throws_ok(
  format($$select public.rpc_apply_moodboard_theme(%L, '{"accent":"red","accentSoft":"#eef1f5","pageBg":"#f8f9fb"}')$$, :'wedding'),
  '22023', 'invalid_theme', 'tema non-hex ditolak');
select throws_ok(
  format($$select public.rpc_apply_moodboard_theme(%L, '{"accent":"#112233","accentSoft":"#eef1f5","pageBg":"#f8f9fb","x":"1"}')$$, :'wedding'),
  '22023', 'invalid_theme', 'kunci tema tak dikenal ditolak');

select tests.login(:'viewer');
select is((select count(*)::int from public.moodboards), 1, 'izin view boleh membaca papan');
select throws_ok(
  format($$insert into public.moodboards (wedding_id, title) values (%L, 'X')$$, :'wedding'),
  '42501', null, 'izin view tidak boleh menambah papan');
select throws_ok(
  format($$select public.rpc_apply_moodboard_theme(%L, '{"accent":"#112233","accentSoft":"#eef1f5","pageBg":"#f8f9fb"}')$$, :'wedding'),
  '42501', null, 'izin view tidak boleh menerapkan tema');

select tests.login(:'luar');
select is((select count(*)::int from public.moodboards) + (select count(*)::int from public.moodboard_images), 0,
  'tenant lain tidak melihat moodboard');
select throws_ok(
  format($$select public.rpc_apply_moodboard_theme(%L, '{"accent":"#112233","accentSoft":"#eef1f5","pageBg":"#f8f9fb"}')$$, :'wedding'),
  '42501', null, 'tenant lain tidak boleh menerapkan tema');

select tests.login_anon();
select throws_ok('select count(*) from public.moodboards', '42501', null, 'anon ditolak');
select tests.logout();

-- Batas jumlah gambar per wedding
insert into public.moodboard_images (wedding_id, moodboard_id, path)
select :'wedding', :'board', :'wedding' || '/moodboard/' || :'board' || '/g' || n || '.jpg'
from generate_series(1, 59) n;
select throws_ok(
  format($$insert into public.moodboard_images (wedding_id, moodboard_id, path)
           values (%L, %L, %L)$$, :'wedding', :'board', :'wedding' || '/moodboard/' || :'board' || '/lebih.jpg'),
  'P0001', 'moodboard_image_limit', 'maksimal 60 gambar per wedding');

-- Hapus papan menghapus gambarnya
delete from public.moodboards where id = :'board';
select is((select count(*)::int from public.moodboard_images), 0, 'hapus papan ikut menghapus gambar');

-- Arsip: wedding arsip tidak bisa diubah
update public.weddings set status = 'archived' where id = :'wedding';
select tests.login(:'both_user');
select throws_ok(
  format($$select public.rpc_apply_moodboard_theme(%L, '{"accent":"#112233","accentSoft":"#eef1f5","pageBg":"#f8f9fb"}')$$, :'wedding'),
  '42501', null, 'wedding terarsip: tema tidak bisa diubah');
select tests.logout();

select * from finish();
rollback;
