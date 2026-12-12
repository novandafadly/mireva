begin;
select plan(9);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_user('lain@example.com') as lain \gset
select tests.create_wedding(:'rina') as wedding \gset
select tests.create_wedding(:'lain', 'Wedding Lain') as other \gset

insert into public.invitations (wedding_id, slug, status) values
  (:'wedding', 'rina-budi', 'published'),
  (:'other', 'draf-lain', 'draft');

insert into public.event_sessions (wedding_id, kind, name) values
  (:'wedding', 'akad', 'Akad'), (:'wedding', 'resepsi', 'Resepsi'), (:'other', 'akad', 'Akad Lain');
select id as akad from public.event_sessions where wedding_id = :'wedding' and kind = 'akad' \gset
select id as resepsi from public.event_sessions where wedding_id = :'wedding' and kind = 'resepsi' \gset
select id as akad_lain from public.event_sessions where wedding_id = :'other' \gset

insert into public.guests (wedding_id, name, side, pax_quota) values
  (:'wedding', 'Tamu Satu', 'both', 4),
  (:'wedding', 'Tamu Dua', 'both', 2),
  (:'wedding', 'Tamu Tiga', 'both', 2),
  (:'wedding', 'Tamu Belum Jawab', 'both', 2),
  (:'other', 'Tamu Lain', 'both', 2);
select id as g1 from public.guests where name = 'Tamu Satu' \gset
select id as g2 from public.guests where name = 'Tamu Dua' \gset
select id as g3 from public.guests where name = 'Tamu Tiga' \gset
select id as gl from public.guests where name = 'Tamu Lain' \gset

-- Tamu 1 hadir di dua sesi (2 lalu 3 orang): dihitung sekali dengan jumlah terbesar.
insert into public.rsvps (wedding_id, guest_id, event_session_id, status, pax_count) values
  (:'wedding', :'g1', :'akad', 'attending', 2),
  (:'wedding', :'g1', :'resepsi', 'attending', 3),
  (:'wedding', :'g2', :'akad', 'attending', 1),
  (:'wedding', :'g2', :'resepsi', 'declined', 0),
  (:'wedding', :'g3', :'akad', 'declined', 0),
  (:'other', :'gl', :'akad_lain', 'attending', 2);

set local role service_role;
select is(
  (select attending_guests from public.rpc_public_rsvp_stats('rina-budi')), 2,
  'tamu hadir dihitung per tamu, bukan per sesi');
select is(
  (select attending_pax from public.rpc_public_rsvp_stats('rina-budi')), 4,
  'jumlah orang memakai angka terbesar per tamu (3 + 1)');
select is(
  (select declined_guests from public.rpc_public_rsvp_stats('rina-budi')), 1,
  'hanya tamu yang menolak semua sesi yang dihitung berhalangan');
select is(
  (select count(*)::integer from public.rpc_public_rsvp_stats('  RINA-budi ')), 1,
  'slug dinormalisasi (spasi dan huruf besar)');
select is(
  (select count(*)::integer from public.rpc_public_rsvp_stats('draf-lain')), 0,
  'undangan draf tidak membocorkan statistik');
select is(
  (select count(*)::integer from public.rpc_public_rsvp_stats('tidak-ada')), 0,
  'slug tak dikenal tidak menghasilkan baris');
reset role;

set local role anon;
select throws_ok(
  $$select * from public.rpc_public_rsvp_stats('rina-budi')$$,
  '42501', null, 'anon tidak bisa memanggil langsung');
reset role;

set local role authenticated;
select throws_ok(
  $$select * from public.rpc_public_rsvp_stats('rina-budi')$$,
  '42501', null, 'authenticated tidak bisa memanggil langsung');
reset role;

-- Hanya agregat: hasil fungsi tidak memuat nama, token, atau data per tamu.
select is(
  pg_get_function_result('public.rpc_public_rsvp_stats(text)'::regprocedure),
  'TABLE(attending_guests integer, attending_pax integer, declined_guests integer)',
  'hasil hanya tiga angka agregat');

select * from finish();
rollback;
