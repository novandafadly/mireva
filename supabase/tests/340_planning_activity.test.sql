begin;
select plan(13);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_user('lain@example.com') as lain \gset
select tests.create_wedding(:'rina') as wedding \gset
select tests.create_wedding(:'lain', 'Wedding Lain') as other \gset

insert into public.budget_categories (wedding_id, name) values (:'wedding', 'Katering');
select id as cat from public.budget_categories where wedding_id = :'wedding' \gset

-- Penulisan oleh sistem (tanpa pengguna login) tidak dihitung sebagai aktivitas.
insert into public.guests (wedding_id, name) values (:'wedding', 'Tamu Seed');
select is((select count(*)::integer from public.planning_activity), 0,
  'penulisan tanpa pengguna login tidak tercatat');

-- Aksi pengguna login tercatat sebagai hitungan per hari dan area.
select tests.login(:'rina');
insert into public.budget_items (wedding_id, category_id, name, estimated_amount)
  values (:'wedding', :'cat', 'Katering utama', 10000000);
insert into public.budget_items (wedding_id, category_id, name, estimated_amount)
  values (:'wedding', :'cat', 'Dekor', 5000000);
insert into public.vendors (wedding_id, category_id, name) values (:'wedding', :'cat', 'Vendor Satu');
insert into public.guests (wedding_id, name) values (:'wedding', 'Tamu Satu');
select tests.logout();

select is(
  (select touches from public.planning_activity where wedding_id = :'wedding' and area = 'budget'),
  2, 'dua aksi anggaran dihitung dalam satu baris harian');
select is(
  (select touches from public.planning_activity where wedding_id = :'wedding' and area = 'vendors'),
  1, 'aksi vendor tercatat');
select is(
  (select touches from public.planning_activity where wedding_id = :'wedding' and area = 'guests'),
  1, 'aksi tamu tercatat');
select is(
  (select count(*)::integer from public.planning_activity where wedding_id = :'other'), 0,
  'wedding lain tidak ikut tercatat');
select is(
  (select day from public.planning_activity where area = 'budget'),
  (now() at time zone 'Asia/Jakarta')::date, 'hari dihitung dalam zona Asia/Jakarta');

-- Tidak ada data pribadi di tabel: tidak ada kolom aktor, nama, atau catatan.
select is(
  (select array_agg(column_name::text order by column_name)
     from information_schema.columns
    where table_schema = 'public' and table_name = 'planning_activity'),
  array['area', 'day', 'touches', 'wedding_id'],
  'tabel hanya menyimpan wedding, hari, area, dan hitungan');

-- RLS: tidak ada akses langsung untuk pengguna.
select tests.login(:'rina');
select throws_ok(
  $$select * from public.planning_activity$$,
  '42501', null, 'pengguna tidak bisa membaca log aktivitas langsung');
select throws_ok(
  $$insert into public.planning_activity (wedding_id, day, area, touches)
    values (gen_random_uuid(), current_date, 'budget', 1)$$,
  '42501', null, 'pengguna tidak bisa menulis log aktivitas langsung');
select tests.logout();

-- Laporan aktivasi: hanya service_role.
set local role authenticated;
select throws_ok(
  $$select * from public.rpc_planning_activation_report(current_date - 30)$$,
  '42501', null, 'authenticated tidak bisa memanggil laporan');
reset role;

set local role service_role;
select is(
  (select budget_filled from public.rpc_planning_activation_report(current_date - 30)
    where wedding_id = :'wedding'),
  true, 'anggaran dengan item terhitung terisi');
select is(
  (select vendor_recorded from public.rpc_planning_activation_report(current_date - 30)
    where wedding_id = :'wedding'),
  true, 'vendor tercatat terdeteksi');
select is(
  (select returned_next_week from public.rpc_planning_activation_report(current_date - 30)
    where wedding_id = :'wedding'),
  false, 'aktif hanya satu hari: belum kembali di minggu berikutnya');
reset role;

select * from finish();
rollback;
