begin;
select plan(20);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_user('album@example.com') as albumer \gset
select tests.create_user('view@example.com') as viewer \gset
select tests.create_user('luar@example.com') as luar \gset
select tests.create_wedding(:'rina') as wedding \gset
select tests.create_wedding(:'luar', 'Wedding Lain') as other_wedding \gset
select tests.add_collaborator(:'wedding', :'albumer', '{"album": "edit"}');
select tests.add_collaborator(:'wedding', :'viewer', '{"album": "view"}');

insert into public.invitations (wedding_id, slug, status) values (:'wedding', 'rina-budi', 'published');
update public.weddings set limits = limits || '{"album.enabled": true, "album.max_photos": 3, "album.max_storage_mb": 1}'
  where id = :'wedding';

-- Tamu (service role) mengunggah
set local role service_role;
select is(
  (select public.rpc_reserve_album_photo('rina-budi', 'Sinta', 'image/jpeg', 300000, true) ->> 'path') like :'wedding' || '/album/%.jpg',
  true, 'reservasi menghasilkan path di folder album wedding');
select throws_ok(
  $$select public.rpc_reserve_album_photo('rina-budi', 'Sinta', 'image/jpeg', 300000, false)$$,
  '22023', 'consent_required', 'tanpa persetujuan ditolak');
select throws_ok(
  $$select public.rpc_reserve_album_photo('rina-budi', 'Sinta', 'image/jpeg', 300000, null)$$,
  '22023', 'consent_required', 'persetujuan null ditolak');
select throws_ok(
  $$select public.rpc_reserve_album_photo('rina-budi', 'Sinta', 'image/svg+xml', 1000, true)$$,
  '22023', 'invalid_file', 'SVG ditolak');
select throws_ok(
  $$select public.rpc_reserve_album_photo('rina-budi', 'Sinta', 'text/html', 1000, true)$$,
  '22023', 'invalid_file', 'HTML ditolak');
select throws_ok(
  $$select public.rpc_reserve_album_photo('rina-budi', 'Sinta', 'image/png', 9000000, true)$$,
  '22023', 'invalid_file', 'file lebih dari 8 MB ditolak');
select throws_ok(
  $$select public.rpc_reserve_album_photo('tidak-ada', 'Sinta', 'image/png', 1000, true)$$,
  'P0002', 'album_unavailable', 'slug tak dikenal ditolak');
-- Kuota storage: 1 MB total, sudah terpakai 300000 byte
select throws_ok(
  $$select public.rpc_reserve_album_photo('rina-budi', 'Dewi', 'image/png', 900000, true)$$,
  '53400', 'album_quota_exceeded', 'kuota storage terlampaui ditolak');
select lives_ok($$select public.rpc_reserve_album_photo('rina-budi', 'Dewi', 'image/png', 100000, true)$$, 'dalam kuota lolos');
select lives_ok($$select public.rpc_reserve_album_photo('rina-budi', 'Eko', 'image/webp', 100000, true)$$, 'foto ketiga lolos');
select throws_ok(
  $$select public.rpc_reserve_album_photo('rina-budi', 'Fani', 'image/png', 1000, true)$$,
  '53400', 'album_quota_exceeded', 'kuota jumlah foto terlampaui ditolak');
-- Foto pending tidak tampil publik
select is((select count(*)::int from public.rpc_public_album('rina-budi')), 0, 'foto pending tidak tampil di galeri publik');
reset role;

-- Moderasi oleh pemilik izin album
select tests.login(:'albumer');
update public.album_photos set status = 'approved' where uploader_name = 'Sinta';
select tests.logout();
set local role service_role;
select is((select count(*)::int from public.rpc_public_album('rina-budi')), 1, 'hanya foto approved tampil publik');
reset role;

-- Menolak foto membebaskan kuota
select tests.login(:'albumer');
update public.album_photos set status = 'rejected' where uploader_name = 'Dewi';
select tests.logout();
set local role service_role;
select lives_ok($$select public.rpc_reserve_album_photo('rina-budi', 'Fani', 'image/png', 1000, true)$$, 'foto ditolak membebaskan kuota');
reset role;

-- Hak akses
select tests.login(:'viewer');
select is((select count(*)::int from public.album_photos), 4, 'izin view boleh membaca foto');
update public.album_photos set status = 'approved' where status = 'pending';
select is((select count(*)::int from public.album_photos where status = 'approved'), 1,
  'view tidak boleh moderasi (RLS menyaring baris)');
select tests.login(:'albumer');
select throws_ok(
  $$update public.album_photos set path = 'x' where uploader_name = 'Sinta'$$, '42501', 'album_photo_immutable', 'kolom selain status tidak bisa diubah');
select throws_ok(
  format($$insert into public.album_photos (wedding_id, path, mime_type, size_bytes, consent_given, consent_at)
           values (%L, %L, 'image/png', 10, true, now())$$, :'wedding', :'wedding' || '/album/x.png'),
  '42501', null, 'authenticated tidak bisa menyisipkan langsung');
select tests.login(:'luar');
select is((select count(*)::int from public.album_photos), 0, 'tenant lain tidak melihat album');
select tests.login_anon();
select throws_ok($$select public.rpc_public_album('rina-budi')$$, '42501', null, 'anon tidak bisa memanggil RPC album');
select tests.logout();

select * from finish();
rollback;
