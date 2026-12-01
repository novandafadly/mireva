begin;
select plan(36);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_user('gedit@example.com') as gedit \gset
select tests.create_user('gview@example.com') as gview \gset
select tests.create_user('nobody@example.com') as nobody \gset
select tests.create_user('luar@example.com') as luar \gset

select tests.create_wedding(:'rina') as wedding \gset
select tests.create_wedding(:'luar', 'Wedding Lain') as other_wedding \gset

select tests.add_collaborator(:'wedding', :'gedit', '{"guests": "edit"}');
select tests.add_collaborator(:'wedding', :'gview', '{"guests": "view"}');
select tests.add_collaborator(:'wedding', :'nobody', '{"planning": "edit"}');

insert into public.event_sessions (wedding_id, kind, name)
values (:'wedding', 'akad', 'Akad Nikah') returning id as session_akad \gset
insert into public.event_sessions (wedding_id, kind, name)
values (:'wedding', 'resepsi', 'Resepsi') returning id as session_resepsi \gset
insert into public.event_sessions (wedding_id, kind, name)
values (:'other_wedding', 'akad', 'Akad Lain') returning id as other_session \gset

-- 1. CRUD grup & tamu oleh guests:edit + normalisasi trigger + token terpisah
select tests.login(:'gedit');
select lives_ok(
  format($$insert into public.guest_groups (wedding_id, name) values (%L, 'Keluarga Inti')$$, :'wedding'),
  'izin guests:edit bisa membuat grup tamu'
);
select id as grp from public.guest_groups where wedding_id = :'wedding' \gset

select throws_ok(
  format($$insert into public.guest_groups (wedding_id, name) values (%L, '  keluarga inti ')$$, :'wedding'),
  '23505', null, 'nama grup duplikat case-insensitive ditolak dalam satu wedding'
);

select lives_ok(
  format($$insert into public.guests (wedding_id, name, phone, group_id, category, side, pax_quota)
           values (%L, '  Budi   Santoso ', '0812-3456-7890', %L, 'vip', 'groom', 2)$$,
    :'wedding', :'grp'),
  'izin guests:edit bisa menambah tamu'
);
select id as guest_a from public.guests where wedding_id = :'wedding' \gset

select results_eq(
  format($$select name_normalized, phone_normalized from public.guests where id = %L$$, :'guest_a'),
  $$values ('budi santoso'::text, '+6281234567890'::text)$$,
  'trigger menormalisasi nama dan nomor 08xx menjadi +62'
);

select ok(
  (select length(invite_token) >= 22 and length(qr_token) >= 22 and invite_token <> qr_token
   from public.guests where id = :'guest_a'),
  'invite_token dan qr_token 128-bit terpisah dibuat otomatis'
);

-- Normalisasi format telepon lain (62xx, 8xx dari Excel, +6208xx, kosong)
insert into public.guests (wedding_id, name, phone, side)
values
  (:'wedding', 'Siti Aminah', '62 813 1111 2222', 'bride'),
  (:'wedding', 'Agus Excel', '81599990000', 'both'),
  (:'wedding', 'Dewi Typo', '+62 0817-2222-3333', 'bride'),
  (:'wedding', 'Tamu Tanpa HP', null, 'groom');

select results_eq(
  format($$select name, phone_normalized from public.guests
           where wedding_id = %L and name in ('Siti Aminah', 'Agus Excel', 'Dewi Typo', 'Tamu Tanpa HP')
           order by name$$, :'wedding'),
  $$values
    ('Agus Excel'::text, '+6281599990000'::text),
    ('Dewi Typo'::text, '+6281722223333'::text),
    ('Siti Aminah'::text, '+6281311112222'::text),
    ('Tamu Tanpa HP'::text, null::text)$$,
  'normalisasi telepon menangani 62xx, 8xx, +6208xx, dan null'
);

-- Duplikat nama + telepon diizinkan di DB (ditandai di UI, bukan diblokir)
select lives_ok(
  format($$insert into public.guests (wedding_id, name, phone, side)
           values (%L, 'Budi Santoso', '+6281234567890', 'groom')$$, :'wedding'),
  'duplikat nama dan nomor tidak diblokir di DB (ditandai bukan diblokir)'
);

-- 2. guest_sessions dan view guest_status
select lives_ok(
  format($$insert into public.guest_sessions (wedding_id, guest_id, event_session_id)
           values (%L, %L, %L), (%L, %L, %L)$$,
    :'wedding', :'guest_a', :'session_akad',
    :'wedding', :'guest_a', :'session_resepsi'),
  'tamu bisa ditautkan ke beberapa sesi acara'
);

select is(
  (select status from public.guest_status where guest_id = :'guest_a'),
  'not_sent',
  'guest_status awal adalah not_sent'
);

update public.guests set sent_at = now() where id = :'guest_a';
select is(
  (select status from public.guest_status where guest_id = :'guest_a'),
  'sent',
  'guest_status menjadi sent saat sent_at terisi'
);

update public.guests set opened_at = now() where id = :'guest_a';
select is(
  (select status from public.guest_status where guest_id = :'guest_a'),
  'opened',
  'guest_status menjadi opened saat opened_at terisi'
);

-- Pencarian trigram / ilike
select is(
  (select count(*) from public.guests where wedding_id = :'wedding' and name_normalized ilike '%santoso%')::int,
  2,
  'pencarian pada name_normalized menemukan tamu yang cocok'
);

-- 3. Limit guests.max dan pengecualian walk_in serta atomik batch
select tests.logout();
-- Saat ini sudah ada 6 tamu non-walk-in. Set limit = 7.
update public.weddings set limits = limits || '{"guests.max": 7}' where id = :'wedding';

select tests.login(:'gedit');
-- Batch 2 tamu (menjadi 8 > 7) harus gagal ATOMIK (0 tersisip)
select throws_ok(
  format($$insert into public.guests (wedding_id, name, source)
           values (%L, 'Batch 1', 'import'), (%L, 'Batch 2', 'import')$$,
    :'wedding', :'wedding'),
  'P0001', 'limit_exceeded:guests.max',
  'batch yang melampaui guests.max ditolak'
);
select is(
  (select count(*) from public.guests where wedding_id = :'wedding' and name like 'Batch %')::int,
  0,
  'batch yang melampaui guests.max batal secara atomik (0 baris tersimpan)'
);

-- 1 tamu lagi pas 7 -> berhasil
select lives_ok(
  format($$insert into public.guests (wedding_id, name) values (%L, 'Tamu Ketujuh')$$, :'wedding'),
  'tamu tepat di batas guests.max diterima'
);

-- Tamu ke-8 manual -> ditolak
select throws_ok(
  format($$insert into public.guests (wedding_id, name) values (%L, 'Tamu Kedelapan')$$, :'wedding'),
  'P0001', 'limit_exceeded:guests.max',
  'tamu manual melewati guests.max ditolak'
);

-- Tamu walk_in melewati batas -> TETAP DITERIMA
select lives_ok(
  format($$insert into public.guests (wedding_id, name, source)
           values (%L, 'Tamu Dadakan Hari H', 'walk_in')$$, :'wedding'),
  'tamu walk_in dikecualikan dari batas guests.max'
);

-- 4. FK lintas-tenant ditolak (23503)
select tests.logout();
insert into public.guest_groups (wedding_id, name)
values (:'other_wedding', 'Grup Tetangga') returning id as other_group \gset
insert into public.guests (wedding_id, name)
values (:'other_wedding', 'Tamu Tetangga') returning id as other_guest \gset

select tests.login(:'rina');
select throws_ok(
  format($$insert into public.guests (wedding_id, name, group_id, source)
           values (%L, 'Lintas Grup', %L, 'walk_in')$$, :'wedding', :'other_group'),
  '23503', null, 'tamu tidak bisa merujuk grup wedding lain'
);
select throws_ok(
  format($$insert into public.guest_sessions (wedding_id, guest_id, event_session_id)
           values (%L, %L, %L)$$, :'wedding', :'guest_a', :'other_session'),
  '23503', null, 'guest_sessions tidak bisa merujuk sesi wedding lain'
);
select throws_ok(
  format($$insert into public.guest_sessions (wedding_id, guest_id, event_session_id)
           values (%L, %L, %L)$$, :'wedding', :'other_guest', :'session_akad'),
  '23503', null, 'guest_sessions tidak bisa merujuk tamu wedding lain'
);

-- Hapus grup melepas group_id tanpa menghapus tamu atau wedding_id
delete from public.guest_groups where id = :'grp';
select results_eq(
  format($$select wedding_id, group_id from public.guests where id = %L$$, :'guest_a'),
  format($$values (%L::uuid, null::uuid)$$, :'wedding'),
  'hapus grup melepas guests.group_id tanpa menghapus wedding_id atau tamu'
);

-- 5. Matriks peran: view, tanpa izin modul, tenant lain, anon
select tests.login(:'gview');
select is((select count(*) from public.guests)::int, 8, 'izin guests:view membaca semua tamu wedding-nya');
select is((select count(*) from public.guest_status)::int, 8, 'izin guests:view membaca view guest_status');
select is((select count(*) from public.guest_sessions)::int, 2, 'izin guests:view membaca guest_sessions');
select throws_ok(
  format($$insert into public.guests (wedding_id, name, source) values (%L, 'X', 'walk_in')$$, :'wedding'),
  '42501', null, 'izin guests:view tidak bisa menambah tamu'
);
select throws_ok(
  format($$insert into public.guest_groups (wedding_id, name) values (%L, 'Grup View')$$, :'wedding'),
  '42501', null, 'izin guests:view tidak bisa menambah grup'
);

select tests.login(:'nobody');
select is((select count(*) from public.guests)::int, 0, 'tanpa izin guests tidak membaca tamu');
select is((select count(*) from public.guest_status)::int, 0, 'tanpa izin guests tidak membaca guest_status');

select tests.login(:'luar');
select is((select count(*) from public.guests where wedding_id = :'wedding')::int, 0, 'tenant lain tidak membaca tamu');
select is((select count(*) from public.guest_status where wedding_id = :'wedding')::int, 0, 'tenant lain tidak membaca guest_status');

select tests.login_anon();
select throws_ok('select count(*) from public.guests', '42501', null, 'anon ditolak (guests)');
select throws_ok('select count(*) from public.guest_groups', '42501', null, 'anon ditolak (guest_groups)');
select throws_ok('select count(*) from public.guest_sessions', '42501', null, 'anon ditolak (guest_sessions)');
select throws_ok('select count(*) from public.guest_status', '42501', null, 'anon ditolak (guest_status)');

-- 6. Wedding arsip: baca boleh, tulis ditolak
select tests.logout();
update public.weddings set status = 'archived' where id = :'wedding';
select tests.login(:'rina');
select is((select count(*) from public.guests)::int, 8, 'arsip: owner tetap membaca tamu');
select throws_ok(
  format($$insert into public.guests (wedding_id, name, source) values (%L, 'Arsip', 'walk_in')$$, :'wedding'),
  '42501', null, 'arsip: owner tidak bisa menambah tamu'
);

select tests.logout();
select * from finish();
rollback;
