begin;
select plan(33);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_user('iedit@example.com') as iedit \gset
select tests.create_user('iview@example.com') as iview \gset
select tests.create_user('gview@example.com') as gview \gset
select tests.create_user('luar@example.com') as luar \gset

select tests.create_wedding(:'rina') as wedding \gset
select tests.create_wedding(:'luar', 'Wedding Lain') as other_wedding \gset

select tests.add_collaborator(:'wedding', :'iedit', '{"invitation": "edit"}');
select tests.add_collaborator(:'wedding', :'iview', '{"invitation": "view"}');
select tests.add_collaborator(:'wedding', :'gview', '{"guests": "view"}');

insert into public.event_sessions (wedding_id, kind, name)
values (:'wedding', 'akad', 'Akad Nikah') returning id as session_akad \gset
insert into public.event_sessions (wedding_id, kind, name)
values (:'wedding', 'resepsi', 'Resepsi') returning id as session_resepsi \gset

insert into public.guests (wedding_id, name, pax_quota)
values (:'wedding', 'Budi Santoso', 2)
returning id as guest_id, invite_token as guest_token, qr_token as guest_qr \gset

-- Tamu hanya diundang ke sesi Akad (bukan Resepsi)
insert into public.guest_sessions (wedding_id, guest_id, event_session_id)
values (:'wedding', :'guest_id', :'session_akad');

-- 1. Bucket invitation-media publik tapi hanya gambar (tolak HTML/SVG)
select is(
  (select public from storage.buckets where id = 'invitation-media'), true,
  'bucket invitation-media publik baca'
);
select ok(
  (select not (allowed_mime_types && array['text/html', 'image/svg+xml'])
     from storage.buckets where id = 'invitation-media'),
  'bucket invitation-media menolak HTML dan SVG'
);

-- 2. Invitations: slug reserved ditolak, slug valid diterima
select tests.login(:'iedit');
select throws_ok(
  format($$insert into public.invitations (wedding_id, slug) values (%L, 'admin')$$, :'wedding'),
  '23514', null, 'slug reserved (admin) ditolak'
);
select throws_ok(
  format($$insert into public.invitations (wedding_id, slug) values (%L, 'ab')$$, :'wedding'),
  '23514', null, 'slug kurang dari 3 karakter ditolak'
);
select lives_ok(
  format($$insert into public.invitations (wedding_id, slug, template_key, status)
           values (%L, 'rina-budi-2027', 'kertas-klasik', 'published')$$, :'wedding'),
  'izin invitation:edit bisa membuat undangan'
);

-- 3. Wrapper public RPC menolak anon dan authenticated
select throws_ok(
  format($$select public.rpc_mark_invitation_opened(%L)$$, :'guest_token'),
  '42501', null, 'authenticated ditolak memanggil rpc_mark_invitation_opened'
);
select throws_ok(
  format($$select public.rpc_submit_rsvp(%L, '[]'::jsonb, null, null)$$, :'guest_token'),
  '42501', null, 'authenticated ditolak memanggil rpc_submit_rsvp'
);

-- rsvps & guest_messages tidak dapat di-insert langsung oleh klien
select throws_ok(
  format($$insert into public.rsvps (wedding_id, guest_id, event_session_id, status, pax_count)
           values (%L, %L, %L, 'attending', 1)$$, :'wedding', :'guest_id', :'session_akad'),
  '42501', null, 'klien tidak bisa menulis langsung ke tabel rsvps'
);
select throws_ok(
  format($$insert into public.guest_messages (wedding_id, guest_id, display_name, message)
           values (%L, %L, 'Budi', 'Selamat!')$$, :'wedding', :'guest_id'),
  '42501', null, 'klien tidak bisa menulis langsung ke tabel guest_messages'
);

select tests.login_anon();
select throws_ok('select count(*) from public.invitations', '42501', null, 'anon ditolak (invitations)');
select throws_ok('select count(*) from public.rsvps', '42501', null, 'anon ditolak (rsvps)');
select throws_ok('select count(*) from public.guest_messages', '42501', null, 'anon ditolak (guest_messages)');
select throws_ok(
  format($$select public.rpc_mark_invitation_opened(%L)$$, :'guest_token'),
  '42501', null, 'anon ditolak memanggil rpc_mark_invitation_opened'
);
select throws_ok(
  format($$select public.rpc_submit_rsvp(%L, '[]'::jsonb, null, null)$$, :'guest_token'),
  '42501', null, 'anon ditolak memanggil rpc_submit_rsvp'
);

-- 4. service_role: mark_invitation_opened idempoten
select tests.logout();
set local role service_role;

select is(
  public.rpc_mark_invitation_opened('token-salah-123456789012'),
  false,
  'mark_invitation_opened mengembalikan false untuk token salah'
);
select is(
  public.rpc_mark_invitation_opened(:'guest_token'),
  true,
  'mark_invitation_opened menandai tamu valid'
);
reset role;
select opened_at as first_opened from public.guests where id = :'guest_id' \gset
select ok(:'first_opened' is not null, 'opened_at terisi saat pertama dibuka');

set local role service_role;
select is(
  public.rpc_mark_invitation_opened(:'guest_token'),
  true,
  'mark_invitation_opened idempoten pada pemanggilan ulang'
);
reset role;
select is(
  (select opened_at from public.guests where id = :'guest_id'),
  :'first_opened'::timestamptz,
  'pemanggilan ulang tidak mengubah timestamp opened_at awal'
);

-- 5. service_role: submit_rsvp validasi ketat
set local role service_role;

select throws_ok(
  format($$select public.rpc_submit_rsvp('token-salah-123456789012',
    jsonb_build_array(jsonb_build_object('event_session_id', %L, 'status', 'attending', 'pax_count', 1)),
    null, null)$$, :'session_akad'),
  'P0001', 'invalid_token',
  'submit_rsvp menolak token salah'
);

select throws_ok(
  format($$select public.rpc_submit_rsvp(%L,
    jsonb_build_array(jsonb_build_object('event_session_id', %L, 'status', 'attending', 'pax_count', 1)),
    null, null)$$, :'guest_token', :'session_resepsi'),
  'P0001', 'session_not_invited',
  'submit_rsvp menolak sesi yang tidak diundang'
);

select throws_ok(
  format($$select public.rpc_submit_rsvp(%L,
    jsonb_build_array(jsonb_build_object('event_session_id', %L, 'status', 'attending', 'pax_count', 3)),
    null, null)$$, :'guest_token', :'session_akad'),
  'P0001', 'pax_exceeds_quota',
  'submit_rsvp menolak pax melebihi pax_quota'
);

-- Lewat deadline ditolak
reset role;
update public.invitations set rsvp_deadline = now() - interval '1 hour' where wedding_id = :'wedding';
set local role service_role;
select throws_ok(
  format($$select public.rpc_submit_rsvp(%L,
    jsonb_build_array(jsonb_build_object('event_session_id', %L, 'status', 'attending', 'pax_count', 1)),
    null, null)$$, :'guest_token', :'session_akad'),
  'P0001', 'rsvp_deadline_passed',
  'submit_rsvp menolak bila melewati rsvp_deadline'
);

-- Kembalikan deadline ke masa depan, submit attending + ucapan sukses
reset role;
update public.invitations set rsvp_deadline = now() + interval '7 days' where wedding_id = :'wedding';
set local role service_role;
select is(
  (public.rpc_submit_rsvp(
    :'guest_token',
    jsonb_build_array(jsonb_build_object('event_session_id', :'session_akad', 'status', 'attending', 'pax_count', 2)),
    'Pak Budi',
    'Semoga sakinah mawaddah warahmah!'
  )) ->> 'qr_token',
  :'guest_qr',
  'submit_rsvp hadir mengembalikan qr_token dan menyimpan RSVP + ucapan'
);

-- View guest_status berubah menjadi rsvp_attending
reset role;
select tests.login(:'gview');
select is(
  (select status from public.guest_status where guest_id = :'guest_id'),
  'rsvp_attending',
  'guest_status memprioritaskan rsvp_attending di atas opened'
);
select is((select count(*) from public.rsvps)::int, 1, 'izin guests:view membaca rsvps');
select is((select count(*) from public.guest_messages)::int, 1, 'izin guests:view membaca guest_messages');

-- Ubah RSVP menjadi declined -> pax_count otomatis 0, qr_token null, status rsvp_declined
select tests.logout();
set local role service_role;
select is(
  (public.rpc_submit_rsvp(
    :'guest_token',
    jsonb_build_array(jsonb_build_object('event_session_id', :'session_akad', 'status', 'declined', 'pax_count', 0)),
    null,
    null
  )) ->> 'qr_token',
  null,
  'submit_rsvp declined tidak mengembalikan qr_token'
);
reset role;
select is(
  (select pax_count from public.rsvps where guest_id = :'guest_id' and event_session_id = :'session_akad'),
  0,
  'RSVP declined menyimpan pax_count = 0'
);

-- 6. Moderasi ucapan (is_hidden) oleh invitation:edit saja, kolom message tidak boleh diubah
select tests.login(:'iedit');
select lives_ok(
  format($$update public.guest_messages set is_hidden = true where wedding_id = %L$$, :'wedding'),
  'izin invitation:edit bisa menyembunyikan ucapan'
);
select throws_ok(
  format($$update public.guest_messages set message = 'Diubah paksa' where wedding_id = %L$$, :'wedding'),
  '42501', null,
  'invitation:edit hanya boleh mengubah is_hidden pada guest_messages'
);

-- 7. Isolasi tenant & view-only
select tests.login(:'iview');
update public.invitations set status = 'draft' where wedding_id = :'wedding';
select tests.logout();
select is(
  (select status from public.invitations where wedding_id = :'wedding'), 'published',
  'izin invitation:view tidak bisa mengubah undangan'
);

select tests.login(:'luar');
select is(
  (select count(*) from public.invitations where wedding_id = :'wedding')::int, 0,
  'tenant lain tidak melihat undangan'
);

select tests.logout();
select * from finish();
rollback;
