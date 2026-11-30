begin;
select plan(35);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_user('edit@example.com') as editor \gset
select tests.create_user('view@example.com') as viewer \gset
select tests.create_user('none@example.com') as nobody \gset
select tests.create_user('orang-luar@example.com') as luar \gset
select tests.create_wedding(:'rina') as wedding \gset
-- `luar` adalah owner wedding lain: punya akun dan wedding, bukan anggota di sini.
select tests.create_wedding(:'luar', 'Wedding Lain') as other_wedding \gset
select tests.add_collaborator(:'wedding', :'editor', '{"planning": "edit"}');
select tests.add_collaborator(:'wedding', :'viewer', '{"planning": "view"}');
select tests.add_collaborator(:'wedding', :'nobody', '{"budget": "edit"}');

insert into public.checklist_items (wedding_id, stage, title)
values (:'wedding', 'm3', 'Urus berkas') returning id as item \gset
insert into public.checklist_items (wedding_id, stage, title)
values (:'other_wedding', 'm3', 'Tugas lain') returning id as other_item \gset

select :'wedding' || '/planning/' || :'item' || '/a.pdf' as path \gset
select :'other_wedding' || '/planning/' || :'other_item' || '/b.pdf' as other_path \gset

-- konfigurasi bucket
select is(
  (select public from storage.buckets where id = 'wedding-files'), false,
  'bucket wedding-files privat'
);
select is(
  (select file_size_limit from storage.buckets where id = 'wedding-files'), 10485760::bigint,
  'bucket membatasi ukuran 10 MB'
);
select ok(
  (select not (allowed_mime_types && array['text/html', 'image/svg+xml'])
     from storage.buckets where id = 'wedding-files'),
  'bucket menolak HTML dan SVG'
);

-- unggah
select tests.login(:'editor');
select lives_ok(
  format($$insert into storage.objects (bucket_id, name, metadata)
           values ('wedding-files', %L, '{"size": 1234, "mimetype": "application/pdf"}')$$, :'path'),
  'izin edit bisa mengunggah ke path wedding-nya'
);
select throws_ok(
  format($$insert into storage.objects (bucket_id, name) values ('wedding-files', %L)$$,
    :'other_path'),
  '42501', null, 'tidak bisa mengunggah ke path wedding lain'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('wedding-files', 'bukan-uuid/planning/x')$$,
  '42501', null, 'path tanpa wedding_id ditolak tanpa galat cast'
);
select throws_ok(
  format($$insert into storage.objects (bucket_id, name) values ('wedding-files', %L)$$,
    :'wedding' || '/rahasia/x.pdf'),
  '42501', null, 'segmen modul yang tidak dikenal ditolak'
);

select lives_ok(
  format($$insert into public.attachments (wedding_id, entity_type, entity_id, path, file_name,
             mime_type, size_bytes)
           values (%L, 'checklist_item', %L, %L, 'KTP.pdf', 'text/html', 1)$$,
    :'wedding', :'item', :'path'),
  'izin edit bisa mencatat metadata'
);
select results_eq(
  format($$select mime_type, size_bytes, uploaded_by from public.attachments where path = %L$$,
    :'path'),
  format($$values ('application/pdf'::text, 1234::bigint, %L::uuid)$$, :'editor'),
  'tipe dan ukuran disalin dari objek, pengunggah dari sesi'
);
select throws_ok(
  format($$insert into public.attachments (wedding_id, entity_type, entity_id, path, file_name)
           values (%L, 'checklist_item', %L, %L, 'X')$$,
    :'wedding', :'item', :'wedding' || '/planning/' || :'item' || '/belum-ada.pdf'),
  '23503', null, 'metadata tanpa objek ditolak'
);
select throws_ok(
  format($$insert into public.attachments (wedding_id, entity_type, entity_id, path, file_name)
           values (%L, 'checklist_item', %L, %L, 'X')$$,
    :'wedding', :'other_item', :'wedding' || '/planning/' || :'other_item' || '/c.pdf'),
  '23503', null, 'tugas milik wedding lain ditolak'
);
select tests.logout();
insert into storage.objects (bucket_id, name) values ('wedding-files', :'other_path');
select tests.login(:'editor');
select throws_ok(
  format($$insert into public.attachments (wedding_id, entity_type, entity_id, path, file_name)
           values (%L, 'checklist_item', %L, %L, 'X')$$, :'wedding', :'item', :'other_path'),
  '23514', null, 'metadata tidak bisa menunjuk objek wedding lain'
);

-- izin view
select tests.login(:'viewer');
select is(
  (select count(*) from storage.objects where bucket_id = 'wedding-files')::int, 1,
  'izin view membaca objek wedding-nya saja'
);
select is((select count(*) from public.attachments)::int, 1, 'izin view membaca metadata');
select throws_ok(
  format($$insert into storage.objects (bucket_id, name) values ('wedding-files', %L)$$,
    :'wedding' || '/planning/' || :'item' || '/v.pdf'),
  '42501', null, 'izin view tidak bisa mengunggah'
);
select throws_ok(
  format($$insert into public.attachments (wedding_id, entity_type, entity_id, path, file_name)
           values (%L, 'checklist_item', %L, %L, 'X')$$, :'wedding', :'item', :'path'),
  '42501', null, 'izin view tidak bisa mencatat metadata'
);
delete from public.attachments;
select set_config('storage.allow_delete_query', 'true', true);
delete from storage.objects where bucket_id = 'wedding-files';
update storage.objects set name = name || '.x' where bucket_id = 'wedding-files';
select tests.logout();
select is(
  (select count(*) from public.attachments where wedding_id = :'wedding')::int, 1,
  'izin view tidak bisa menghapus metadata'
);
select is(
  (select count(*) from storage.objects where name in (:'path', :'other_path'))::int, 2,
  'izin view tidak bisa menghapus atau mengganti nama objek'
);

-- anggota tanpa izin modul planning
select tests.login(:'nobody');
select is(
  (select count(*) from storage.objects where name = :'path')::int, 0,
  'izin modul lain tidak membuka objek planning'
);
select is((select count(*) from public.attachments)::int, 0, 'tanpa izin planning tidak membaca metadata');

-- anggota wedding lain
select tests.login(:'luar');
select is(
  (select count(*) from storage.objects where name = :'path')::int, 0,
  'anggota wedding lain tidak bisa membaca objek'
);
select results_eq(
  $$select name from storage.objects where bucket_id = 'wedding-files'$$,
  format($$values (%L::text)$$, :'other_path'),
  'anggota wedding lain hanya melihat objek miliknya'
);
select is(
  (select count(*) from public.attachments)::int, 0,
  'anggota wedding lain tidak bisa membaca metadata'
);
select throws_ok(
  format($$insert into storage.objects (bucket_id, name) values ('wedding-files', %L)$$,
    :'wedding' || '/planning/' || :'item' || '/susup.pdf'),
  '42501', null, 'anggota wedding lain tidak bisa mengunggah'
);
select throws_ok(
  format($$insert into public.attachments (wedding_id, entity_type, entity_id, path, file_name)
           values (%L, 'checklist_item', %L, %L, 'X')$$, :'wedding', :'item', :'path'),
  '42501', 'forbidden', 'anggota wedding lain ditolak sebelum pengecekan entitas'
);
select set_config('storage.allow_delete_query', 'true', true);
delete from storage.objects where name = :'path';
delete from public.attachments where path = :'path';
select tests.logout();
select is(
  (select count(*) from storage.objects where name = :'path')::int, 1,
  'anggota wedding lain tidak bisa menghapus objek'
);
select is(
  (select count(*) from public.attachments where path = :'path')::int, 1,
  'anggota wedding lain tidak bisa menghapus metadata'
);

-- anon
select tests.login_anon();
select is(
  (select count(*) from storage.objects where bucket_id = 'wedding-files')::int, 0,
  'anon tidak melihat objek'
);
select throws_ok(
  format($$insert into storage.objects (bucket_id, name) values ('wedding-files', %L)$$,
    :'wedding' || '/planning/' || :'item' || '/anon.pdf'),
  '42501', null, 'anon tidak bisa mengunggah'
);
select throws_ok('select count(*) from public.attachments', '42501', null, 'anon ditolak (metadata)');

-- wedding diarsipkan: baca tetap, tulis tidak
select tests.logout();
update public.weddings set status = 'archived' where id = :'wedding';
select tests.login(:'rina');
select is(
  (select count(*) from storage.objects where name = :'path')::int, 1,
  'arsip: owner tetap bisa membaca objek'
);
select throws_ok(
  format($$insert into storage.objects (bucket_id, name) values ('wedding-files', %L)$$,
    :'wedding' || '/planning/' || :'item' || '/arsip.pdf'),
  '42501', null, 'arsip: unggah ditolak'
);
select tests.logout();
update public.weddings set status = 'active' where id = :'wedding';

-- menghapus tugas ikut menghapus metadatanya
select tests.login(:'editor');
select lives_ok(
  format($$delete from public.checklist_items where id = %L$$, :'item'),
  'tugas berlampiran bisa dihapus'
);
select tests.logout();
select is(
  (select count(*) from public.attachments where entity_id = :'item')::int, 0,
  'metadata ikut terhapus bersama tugas'
);
-- objeknya masih bisa dihapus oleh editor setelah tugasnya hilang
select tests.login(:'editor');
select set_config('storage.allow_delete_query', 'true', true);
delete from storage.objects where name = :'path';
select tests.logout();
select is(
  (select count(*) from storage.objects where name = :'path')::int, 0,
  'izin edit bisa menghapus objek'
);

select * from finish();
rollback;
