begin;
select plan(33);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_user('eedit@example.com') as eedit \gset
select tests.create_user('eview@example.com') as eview \gset
select tests.create_user('bedit@example.com') as bedit \gset
select tests.create_user('luar@example.com') as luar \gset

select tests.create_wedding(:'rina') as wedding \gset
select tests.create_wedding(:'luar', 'Wedding Lain') as other_wedding \gset

select tests.add_collaborator(:'wedding', :'eedit', '{"event_day": "edit"}');
select tests.add_collaborator(:'wedding', :'eview', '{"event_day": "view"}');
select tests.add_collaborator(:'wedding', :'bedit', '{"budget": "edit"}');

insert into public.event_sessions (wedding_id, kind, name)
values (:'wedding', 'resepsi', 'Resepsi Utama') returning id as session_id \gset
insert into public.event_sessions (wedding_id, kind, name)
values (:'other_wedding', 'resepsi', 'Resepsi Lain') returning id as other_session \gset

-- Set limit guests.max = 1 untuk menguji pengecualian walk-in saat hari H
update public.weddings set limits = limits || '{"guests.max": 1}' where id = :'wedding';

insert into public.guests (wedding_id, name, pax_quota)
values (:'wedding', 'Budi Santoso', 2)
returning id as guest_id, qr_token as guest_qr \gset

insert into public.guest_sessions (wedding_id, guest_id, event_session_id)
values (:'wedding', :'guest_id', :'session_id');

-- 1. Publikasi Realtime mencakup checkins & rsvps
select ok(
  exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'checkins'
  ),
  'tabel checkins masuk publikasi supabase_realtime'
);
select ok(
  exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rsvps'
  ),
  'tabel rsvps masuk publikasi supabase_realtime'
);

-- 2. crew_access & crew_devices CRUD oleh event_day:edit
select tests.login(:'eedit');
select lives_ok(
  format($$insert into public.crew_access (wedding_id, label, token_hash, pin_hash, expires_at)
           values (%L, 'Meja Depan', %L, 'scrypt$aa$bb', now() + interval '2 days')$$,
    :'wedding', repeat('a', 64)),
  'izin event_day:edit bisa membuat link crew_access'
);
select id as access_id from public.crew_access where wedding_id = :'wedding' \gset

select lives_ok(
  format($$insert into public.crew_devices (wedding_id, crew_access_id, device_name, session_token_hash)
           values (%L, %L, 'HP Meja 1', %L)$$,
    :'wedding', :'access_id', repeat('b', 64)),
  'izin event_day:edit bisa mencatat crew_devices'
);
select id as device_id from public.crew_devices where wedding_id = :'wedding' \gset

-- Wrapper RPC menolak authenticated dan anon
select throws_ok(
  format($$select public.rpc_crew_check_in(%L, %L, %L, %L, null, 1, 'qr', %L, now(), null, null, null, null)$$,
    :'wedding', :'device_id', :'session_id', gen_random_uuid(), :'guest_qr'),
  '42501', null, 'authenticated ditolak memanggil rpc_crew_check_in'
);

select tests.login_anon();
select throws_ok('select count(*) from public.crew_access', '42501', null, 'anon ditolak (crew_access)');
select throws_ok('select count(*) from public.crew_devices', '42501', null, 'anon ditolak (crew_devices)');
select throws_ok('select count(*) from public.checkins', '42501', null, 'anon ditolak (checkins)');
select throws_ok('select count(*) from public.gifts', '42501', null, 'anon ditolak (gifts)');
select throws_ok(
  format($$select public.rpc_crew_check_in(%L, %L, %L, %L, null, 1, 'qr', %L, now(), null, null, null, null)$$,
    :'wedding', :'device_id', :'session_id', gen_random_uuid(), :'guest_qr'),
  '42501', null, 'anon ditolak memanggil rpc_crew_check_in'
);

-- 3. service_role: rpc_crew_check_in (QR, over_quota, idempoten, duplikat, walk-in, gift)
select tests.logout();
select gen_random_uuid() as op1 \gset
select gen_random_uuid() as op2 \gset
select gen_random_uuid() as op3 \gset
select gen_random_uuid() as op4 \gset

set local role service_role;

-- Check-in QR dengan pax_actual = 3 (> pax_quota = 2) -> diterima dengan peringatan over_quota = true + amplop
select results_eq(
  format($$select res ->> 'status', (res ->> 'over_quota')::boolean
           from (select public.rpc_crew_check_in(
             %L, %L, %L, %L, null, 3, 'qr', %L, now(), null, 'envelope_cash', 'AMP-01', null
           ) as res) t$$,
    :'wedding', :'device_id', :'session_id', :'op1', :'guest_qr'),
  $$values ('checked_in'::text, true)$$,
  'check-in QR dengan pax_actual > pax_quota diterima dan menandai over_quota = true'
);

-- Pemanggilan ulang client_op_id yang sama -> idempoten
select is(
  (public.rpc_crew_check_in(
    :'wedding', :'device_id', :'session_id', :'op1', null, 3, 'qr', :'guest_qr', now(), null, null, null, null
  )) ->> 'status',
  'idempotent',
  'client_op_id yang sama bersifat idempoten'
);

-- Perangkat lain / client_op_id berbeda untuk tamu & sesi yang sama -> duplicate
select results_eq(
  format($$select res ->> 'status', res -> 'existing_checkin' ->> 'device_name'
           from (select public.rpc_crew_check_in(
             %L, %L, %L, %L, null, 1, 'qr', %L, now(), null, null, null, null
           ) as res) t$$,
    :'wedding', :'device_id', :'session_id', :'op2', :'guest_qr'),
  $$values ('duplicate'::text, 'HP Meja 1'::text)$$,
  'indeks parsial mencegah check-in ganda dan mengembalikan detail check-in sebelumnya'
);

-- Walk-in melewati batas guests.max = 1 -> tetap diterima!
select is(
  (public.rpc_crew_check_in(
    :'wedding', :'device_id', :'session_id', :'op3', null, 2, 'walk_in', null, now(), 'Tamu Dadakan', null, null, null
  )) ->> 'status',
  'checked_in',
  'tamu walk-in melewati guests.max tetap berhasil check-in'
);

reset role;
select is(
  (select count(*) from public.gifts where wedding_id = :'wedding' and source = 'checkin')::int,
  1,
  'catatan amplop saat check-in tersimpan di tabel gifts'
);
select is(
  (select status from public.guest_status where guest_id = :'guest_id'),
  'checked_in',
  'view guest_status memprioritaskan checked_in paling tinggi'
);

-- 4. Void check-in: hanya owner, dan hanya kolom voided_* yang boleh diubah
select id as first_checkin from public.checkins where client_op_id = :'op1' \gset

select tests.login(:'eedit');
update public.checkins set voided_at = now(), voided_by = :'eedit' where id = :'first_checkin';
select tests.logout();
select is(
  (select voided_at from public.checkins where id = :'first_checkin'),
  null,
  'kolaborator event_day:edit tidak bisa membatalkan (void) check-in'
);

select tests.login(:'rina');
select throws_ok(
  format($$update public.checkins set pax_actual = 1 where id = %L$$, :'first_checkin'),
  '42501', null,
  'owner hanya boleh mengubah voided_at dan voided_by (pax_actual ditolak)'
);
select lives_ok(
  format($$update public.checkins set voided_at = now(), voided_by = %L where id = %L$$,
    :'rina', :'first_checkin'),
  'owner dapat membatalkan (void) check-in'
);

-- Setelah di-void, tamu yang sama bisa check-in ulang dengan client_op_id baru
select tests.logout();
set local role service_role;
select is(
  (public.rpc_crew_check_in(
    :'wedding', :'device_id', :'session_id', :'op4', null, 2, 'qr', :'guest_qr', now(), null, null, null, null
  )) ->> 'status',
  'checked_in',
  'setelah check-in dibatalkan (void), tamu bisa check-in kembali'
);
reset role;

-- 5. Matriks peran: event_day:view, budget:edit (gifts), tenant lain, FK lintas-tenant, arsip
select tests.login(:'eview');
select is((select count(*) from public.crew_access)::int, 1, 'event_day:view membaca crew_access');
select is((select count(*) from public.checkins)::int, 3, 'event_day:view membaca checkins');
select is((select count(*) from public.gifts)::int, 0, 'event_day:view tidak membaca gifts (milik modul budget)');
select throws_ok(
  format($$insert into public.crew_access (wedding_id, label, token_hash, pin_hash, expires_at)
           values (%L, 'X', %L, 'scrypt$a$b', now() + interval '1 day')$$,
    :'wedding', repeat('c', 64)),
  '42501', null, 'event_day:view tidak bisa menambah crew_access'
);

select tests.login(:'bedit');
select is((select count(*) from public.gifts)::int, 1, 'budget:edit membaca gifts');
select is((select count(*) from public.checkins)::int, 0, 'budget:edit tidak membaca checkins');
select lives_ok(
  format($$update public.gifts set amount = 500000 where wedding_id = %L$$, :'wedding'),
  'budget:edit dapat mengisi nominal amplop pada gifts'
);

select tests.login(:'luar');
select is((select count(*) from public.crew_access where wedding_id = :'wedding')::int, 0, 'tenant lain tidak membaca crew_access');
select is((select count(*) from public.checkins where wedding_id = :'wedding')::int, 0, 'tenant lain tidak membaca checkins');
select is((select count(*) from public.gifts where wedding_id = :'wedding')::int, 0, 'tenant lain tidak membaca gifts');

select tests.login(:'rina');
select throws_ok(
  format($$insert into public.checkins (wedding_id, guest_id, event_session_id, pax_actual, method, client_op_id)
           values (%L, %L, %L, 1, 'manual', %L)$$,
    :'wedding', :'guest_id', :'other_session', gen_random_uuid()),
  '23503', null, 'checkins lintas-tenant gagal FK komposit 23503'
);

-- Wedding arsip: baca boleh, tulis ditolak
select tests.logout();
update public.weddings set status = 'archived' where id = :'wedding';
select tests.login(:'rina');
select is((select count(*) from public.checkins)::int, 3, 'arsip: owner tetap membaca checkins');
select throws_ok(
  format($$insert into public.crew_access (wedding_id, label, token_hash, pin_hash, expires_at)
           values (%L, 'Arsip', %L, 'scrypt$a$b', now() + interval '1 day')$$,
    :'wedding', repeat('d', 64)),
  '42501', null, 'arsip: owner tidak bisa membuat crew_access'
);

select tests.logout();
select * from finish();
rollback;
