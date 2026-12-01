begin;
select plan(36);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_user('vedit@example.com') as vedit \gset
select tests.create_user('vview@example.com') as vview \gset
select tests.create_user('bedit@example.com') as bedit \gset
select tests.create_user('both@example.com') as both_edit \gset
select tests.create_user('luar@example.com') as luar \gset

select tests.create_wedding(:'rina') as wedding \gset
select tests.create_wedding(:'luar', 'Wedding Lain') as other_wedding \gset

select tests.add_collaborator(:'wedding', :'vedit', '{"vendors": "edit"}');
select tests.add_collaborator(:'wedding', :'vview', '{"vendors": "view"}');
select tests.add_collaborator(:'wedding', :'bedit', '{"budget": "edit"}');
select tests.add_collaborator(:'wedding', :'both_edit', '{"vendors": "edit", "budget": "edit"}');

insert into public.budget_categories (wedding_id, name)
values (:'wedding', 'Katering') returning id as category \gset
insert into public.budget_categories (wedding_id, name)
values (:'other_wedding', 'Katering Lain') returning id as other_category \gset

insert into public.budget_items (wedding_id, category_id, name, estimated_amount)
values (:'wedding', :'category', 'Katering Utama', 50000000) returning id as budget_item \gset

insert into public.vendors (wedding_id, category_id, name, status)
values (:'other_wedding', :'other_category', 'Vendor Lain', 'survey') returning id as other_vendor \gset

-- 1. Collaborator dengan hanya vendors: edit
select tests.login(:'vedit');
select is(
  (select count(*) from public.budget_categories)::int, 1,
  'izin vendors:edit bisa membaca nama kategori anggaran'
);
select lives_ok(
  format($$insert into public.vendors (wedding_id, category_id, name, contact_name, phone, status, rating)
           values (%L, %L, 'Katering Melati', 'Bu Sari', '08123456789', 'negotiation', 4)$$,
    :'wedding', :'category'),
  'izin vendors:edit bisa menambah vendor'
);
select id as vendor from public.vendors where wedding_id = :'wedding' \gset

select lives_ok(
  format($$insert into public.vendor_offers (wedding_id, vendor_id, package_name, price, inclusions, is_selected)
           values (%L, %L, 'Paket 500 Pax', 45000000, 'Buffet + 3 stall', true)$$,
    :'wedding', :'vendor'),
  'izin vendors:edit bisa menambah penawaran vendor'
);
select id as offer from public.vendor_offers where vendor_id = :'vendor' \gset

-- Validasi batas dan constraint
select throws_ok(
  format($$insert into public.vendors (wedding_id, category_id, name, rating)
           values (%L, %L, 'Rating Salah', 6)$$, :'wedding', :'category'),
  '23514', null, 'rating di luar 1..5 ditolak'
);
select throws_ok(
  format($$insert into public.vendor_offers (wedding_id, vendor_id, package_name, price)
           values (%L, %L, 'Harga Negatif', -1)$$, :'wedding', :'vendor'),
  '23514', null, 'harga penawaran negatif ditolak'
);
select throws_ok(
  format($$insert into public.vendor_offers (wedding_id, vendor_id, package_name, price)
           values (%L, %L, 'Harga Terlalu Besar', 1000000000001)$$, :'wedding', :'vendor'),
  '23514', null, 'harga penawaran melewati batas 1 triliun (D-030) ditolak'
);
select throws_ok(
  format($$insert into public.vendor_offers (wedding_id, vendor_id, package_name, price, is_selected)
           values (%L, %L, 'Paket Kedua Terpilih', 40000000, true)$$, :'wedding', :'vendor'),
  '23505', null, 'hanya satu penawaran per vendor yang boleh is_selected'
);

-- Dual RBAC: vendors:edit saja tidak bisa menautkan ke budget_items atau membuat payments
update public.budget_items set vendor_id = :'vendor' where id = :'budget_item';
select throws_ok(
  format($$insert into public.payments (wedding_id, budget_item_id, vendor_id, label, kind, amount)
           values (%L, %L, %L, 'DP Katering', 'dp', 10000000)$$,
    :'wedding', :'budget_item', :'vendor'),
  '42501', null, 'izin vendors:edit saja tidak bisa membuat pembayaran'
);
select tests.logout();
select is(
  (select vendor_id from public.budget_items where id = :'budget_item'), null,
  'izin vendors:edit saja tidak bisa menautkan vendor ke item anggaran'
);

-- 2. Collaborator dengan vendors:edit + budget:edit bisa menautkan anggaran & pembayaran
select tests.login(:'both_edit');
update public.budget_items set vendor_id = :'vendor' where id = :'budget_item';
select is(
  (select vendor_id from public.budget_items where id = :'budget_item'), :'vendor'::uuid,
  'izin ganda vendors:edit + budget:edit bisa menautkan vendor ke item anggaran'
);
select lives_ok(
  format($$insert into public.payments (wedding_id, budget_item_id, vendor_id, label, kind, amount)
           values (%L, %L, %L, 'DP Katering', 'dp', 10000000)$$,
    :'wedding', :'budget_item', :'vendor'),
  'izin ganda bisa membuat jadwal pembayaran bertaut vendor'
);

-- 3. FK lintas-tenant ditolak (23503)
select tests.login(:'rina');
select throws_ok(
  format($$insert into public.vendors (wedding_id, category_id, name)
           values (%L, %L, 'Kategori Tetangga')$$, :'wedding', :'other_category'),
  '23503', null, 'vendor tidak bisa merujuk kategori wedding lain'
);
select throws_ok(
  format($$insert into public.vendor_offers (wedding_id, vendor_id, package_name, price)
           values (%L, %L, 'Penawaran Tetangga', 1000000)$$, :'wedding', :'other_vendor'),
  '23503', null, 'penawaran tidak bisa merujuk vendor wedding lain'
);
select throws_ok(
  format($$update public.budget_items set vendor_id = %L where id = %L$$,
    :'other_vendor', :'budget_item'),
  '23503', null, 'item anggaran tidak bisa merujuk vendor wedding lain'
);
select throws_ok(
  format($$insert into public.payments (wedding_id, budget_item_id, vendor_id, label, kind, amount)
           values (%L, %L, %L, 'DP Tetangga', 'dp', 500000)$$,
    :'wedding', :'budget_item', :'other_vendor'),
  '23503', null, 'pembayaran tidak bisa merujuk vendor wedding lain'
);

-- 4. Lampiran untuk entity_type = 'vendor'
select :'wedding' || '/vendors/' || :'vendor' || '/penawaran.pdf' as vendor_path \gset
select tests.login(:'vedit');
select lives_ok(
  format($$insert into storage.objects (bucket_id, name, metadata)
           values ('wedding-files', %L, '{"size": 4096, "mimetype": "application/pdf"}')$$,
    :'vendor_path'),
  'izin vendors:edit bisa mengunggah lampiran ke path vendors'
);
select lives_ok(
  format($$insert into public.attachments (wedding_id, entity_type, entity_id, path, file_name)
           values (%L, 'vendor', %L, %L, 'Kontrak.pdf')$$,
    :'wedding', :'vendor', :'vendor_path'),
  'izin vendors:edit bisa mencatat metadata lampiran vendor'
);
select results_eq(
  format($$select mime_type, size_bytes from public.attachments where path = %L$$, :'vendor_path'),
  $$values ('application/pdf'::text, 4096::bigint)$$,
  'metadata lampiran vendor menyalin tipe dan ukuran dari objek Storage'
);
select throws_ok(
  format($$insert into public.attachments (wedding_id, entity_type, entity_id, path, file_name)
           values (%L, 'vendor', %L, %L, 'X.pdf')$$,
    :'wedding', :'other_vendor',
    :'wedding' || '/vendors/' || :'other_vendor' || '/x.pdf'),
  '23503', 'attachment_entity_not_found',
  'lampiran vendor dengan entity_id tidak ada/milik tenant lain ditolak'
);

-- 5. Izin view vs modul lain vs tenant lain vs anon
select tests.login(:'vview');
select is((select count(*) from public.vendors)::int, 1, 'izin vendors:view membaca vendor');
select is((select count(*) from public.vendor_offers)::int, 1, 'izin vendors:view membaca penawaran');
select is((select count(*) from public.attachments)::int, 1, 'izin vendors:view membaca lampiran vendor');
select throws_ok(
  format($$insert into public.vendors (wedding_id, category_id, name)
           values (%L, %L, 'Tidak Boleh')$$, :'wedding', :'category'),
  '42501', null, 'izin vendors:view tidak bisa menambah vendor'
);
select throws_ok(
  format($$insert into public.vendor_offers (wedding_id, vendor_id, package_name, price)
           values (%L, %L, 'Tidak Boleh', 1000)$$, :'wedding', :'vendor'),
  '42501', null, 'izin vendors:view tidak bisa menambah penawaran'
);

select tests.login(:'bedit');
select is((select count(*) from public.vendors)::int, 0, 'izin budget saja tidak membaca vendor');
select is((select count(*) from public.vendor_offers)::int, 0, 'izin budget saja tidak membaca penawaran');
select is((select count(*) from public.attachments)::int, 0, 'izin budget saja tidak membaca lampiran vendor');

select tests.login(:'luar');
select is(
  (select count(*) from public.vendors where wedding_id = :'wedding')::int, 0,
  'tenant lain tidak membaca vendor'
);
select is(
  (select count(*) from public.vendor_offers where wedding_id = :'wedding')::int, 0,
  'tenant lain tidak membaca penawaran'
);

select tests.login_anon();
select throws_ok('select count(*) from public.vendors', '42501', null, 'anon ditolak (vendors)');
select throws_ok('select count(*) from public.vendor_offers', '42501', null, 'anon ditolak (vendor_offers)');

-- 6. Wedding arsip: baca boleh, tulis ditolak
select tests.logout();
update public.weddings set status = 'archived' where id = :'wedding';
select tests.login(:'rina');
select is((select count(*) from public.vendors)::int, 1, 'arsip: owner tetap membaca vendor');
select throws_ok(
  format($$insert into public.vendors (wedding_id, category_id, name)
           values (%L, %L, 'Arsip')$$, :'wedding', :'category'),
  '42501', null, 'arsip: owner tidak bisa menambah vendor'
);
select tests.logout();
update public.weddings set status = 'active' where id = :'wedding';

-- 7. Hapus vendor melepas vendor_id di budget_items & payments serta menghapus metadata lampiran
select tests.login(:'rina');
delete from public.vendors where id = :'vendor';
select tests.logout();
select results_eq(
  format($$select wedding_id, vendor_id from public.budget_items where id = %L$$, :'budget_item'),
  format($$values (%L::uuid, null::uuid)$$, :'wedding'),
  'hapus vendor melepas budget_items.vendor_id tanpa menghapus wedding_id atau baris item'
);
select results_eq(
  format($$select wedding_id, vendor_id from public.payments where budget_item_id = %L$$, :'budget_item'),
  format($$values (%L::uuid, null::uuid)$$, :'wedding'),
  'hapus vendor melepas payments.vendor_id tanpa menghapus wedding_id atau baris pembayaran'
);
select is(
  (select count(*) from public.attachments where entity_type = 'vendor' and entity_id = :'vendor')::int,
  0,
  'hapus vendor menghapus metadata lampiran terkait'
);

select * from finish();
rollback;
