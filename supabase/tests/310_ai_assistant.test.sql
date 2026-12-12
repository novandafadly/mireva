begin;
select plan(21);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_user('plan-edit@example.com') as planner \gset
select tests.create_user('plan-view@example.com') as viewer \gset
select tests.create_user('budget@example.com') as budgeter \gset
select tests.create_user('luar@example.com') as luar \gset
select tests.create_wedding(:'rina') as wedding \gset
select tests.add_collaborator(:'wedding', :'planner', '{"planning": "edit"}');
select tests.add_collaborator(:'wedding', :'viewer', '{"planning": "view"}');
select tests.add_collaborator(:'wedding', :'budgeter', '{"budget": "edit"}');

-- Percakapan pribadi
select tests.login(:'viewer');
insert into public.ai_threads (wedding_id, title) values (:'wedding', 'Viewer') returning id as vthread \gset
select ok(true, 'planning:view boleh membuat percakapan');
insert into public.ai_messages (wedding_id, thread_id, role, content) values (:'wedding', :'vthread', 'user', 'halo');
select ok(true, 'planning:view boleh menyimpan pesan');
insert into public.ai_actions (wedding_id, thread_id, kind, payload, after_state)
values (:'wedding', :'vthread', 'add_checklist_item', '{"title":"Booking MUA","stage":"m6"}', '{"title":"Booking MUA"}')
returning id as vaction \gset
select ok(true, 'planning:view boleh menyimpan usulan pending');
select throws_ok(
  format($$insert into public.ai_actions (wedding_id, thread_id, kind, payload, after_state, status)
           values (%L, %L, 'add_checklist_item', '{}', '{}', 'applied')$$, :'wedding', :'vthread'),
  '42501', null, 'tidak bisa menyisipkan usulan langsung berstatus applied');
select throws_ok(
  format($$update public.ai_actions set status = 'applied' where id = %L$$, :'vaction'),
  '42501', null, 'klien tidak punya hak update langsung pada usulan');
select throws_ok(
  format($$insert into public.ai_actions (wedding_id, thread_id, kind, payload, after_state)
           values (%L, %L, 'delete_everything', '{}', '{}')$$, :'wedding', :'vthread'),
  '23514', null, 'jenis tindakan tak dikenal ditolak');

-- Usulan pending tidak mengubah data sampai disetujui
select is((select count(*)::int from public.checklist_items where source = 'ai'), 0, 'usulan pending belum mengubah checklist');
-- planning:view saja tidak boleh menerapkan
select throws_ok(
  format($$select public.rpc_decide_ai_action(%L, true)$$, :'vaction'),
  '42501', 'forbidden', 'tanpa planning:edit usulan tidak bisa diterapkan');
select lives_ok(
  format($$select public.rpc_decide_ai_action(%L, false)$$, :'vaction'),
  'menolak usulan tidak butuh izin edit');
select throws_ok(
  format($$select public.rpc_decide_ai_action(%L, false)$$, :'vaction'),
  '22023', 'ai_action_not_pending', 'usulan yang sudah diputuskan tidak bisa diputuskan lagi');

-- Pengguna lain tidak melihat atau memutuskan usulan orang lain
select tests.login(:'planner');
select is((select count(*)::int from public.ai_threads), 0, 'percakapan pengguna lain tidak terlihat');
insert into public.ai_threads (wedding_id) values (:'wedding') returning id as pthread \gset
insert into public.ai_actions (wedding_id, thread_id, kind, payload, after_state)
values (:'wedding', :'pthread', 'add_checklist_item', '{"title":"Sewa tenda","stage":"m3","dueDate":"2027-03-01"}', '{"title":"Sewa tenda"}')
returning id as paction \gset
select throws_ok(
  format($$select public.rpc_decide_ai_action(%L, true)$$, :'vaction'),
  'P0002', 'ai_action_not_found', 'tidak bisa memutuskan usulan milik orang lain');

-- Menyetujui menerapkan di bawah sesi pengguna
select lives_ok(
  format($$select public.rpc_decide_ai_action(%L, true)$$, :'paction'),
  'planning:edit boleh menyetujui usulan');
select is((select count(*)::int from public.checklist_items where source = 'ai' and title = 'Sewa tenda' and needs_review), 1,
  'usulan disetujui menjadi checklist bertanda AI perlu ditinjau');
select is((select status from public.ai_actions where id = :'paction'), 'applied', 'status usulan menjadi applied');

-- Usulan basi tidak diterapkan
insert into public.ai_actions (wedding_id, thread_id, kind, payload, after_state, expires_at)
values (:'wedding', :'pthread', 'add_checklist_item', '{"title":"Basi","stage":"m3"}', '{}', now() - interval '1 minute')
returning id as stale \gset
select is((select public.rpc_decide_ai_action(:'stale', true) ->> 'status'), 'expired', 'usulan basi dikembalikan expired');
select is((select count(*)::int from public.checklist_items where title = 'Basi'), 0, 'usulan basi tidak mengubah data');

-- Payload rusak ditolak
insert into public.ai_actions (wedding_id, thread_id, kind, payload, after_state)
values (:'wedding', :'pthread', 'add_checklist_item', '{"title":"X","stage":"zzz"}', '{}')
returning id as bad \gset
select throws_ok(
  format($$select public.rpc_decide_ai_action(%L, true)$$, :'bad'),
  '22023', 'invalid_ai_payload', 'payload tahap tak dikenal ditolak');

-- Pemakaian token asisten dicatat tanpa izin anggaran
select lives_ok(
  format($$insert into public.ai_usage (wedding_id, month_wib, feature, tokens_used) values (%L, '2026-12', 'assistant', 100)$$, :'wedding'),
  'planning:view boleh mencatat pemakaian asisten');

select tests.login(:'budgeter');
select throws_ok(
  format($$insert into public.ai_threads (wedding_id) values (%L)$$, :'wedding'),
  '42501', null, 'anggota tanpa izin planning tidak bisa memakai asisten');

select tests.login(:'luar');
select throws_ok(
  format($$select public.rpc_decide_ai_action(%L, true)$$, :'paction'),
  'P0002', null, 'tenant lain tidak bisa memutuskan usulan');
select tests.logout();

select * from finish();
rollback;
