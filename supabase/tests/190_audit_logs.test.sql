begin;
select plan(15);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_user('collab@example.com') as collab \gset
select tests.create_user('luar@example.com') as luar \gset

select tests.create_wedding(:'rina') as wedding \gset
select tests.create_wedding(:'luar', 'Wedding Lain') as other_wedding \gset
select tests.add_collaborator(:'wedding', :'collab', '{"planning": "edit", "guests": "edit"}');

-- 1. Wrapper rpc_write_audit_log & rpc_list_orphan_wedding_files menolak anon & authenticated
select tests.login_anon();
select throws_ok('select count(*) from public.audit_logs', '42501', null, 'anon ditolak membaca audit_logs');
select throws_ok(
  format($$select public.rpc_write_audit_log(%L, 'system', null, 'test', 'wedding', %L, '{}'::jsonb)$$,
    :'wedding', :'wedding'),
  '42501', null, 'anon ditolak memanggil rpc_write_audit_log'
);
select throws_ok(
  $$select * from public.rpc_list_orphan_wedding_files(60, 10)$$,
  '42501', null, 'anon ditolak memanggil rpc_list_orphan_wedding_files'
);

select tests.login(:'rina');
select throws_ok(
  format($$select public.rpc_write_audit_log(%L, 'user', %L, 'test', 'wedding', %L, '{}'::jsonb)$$,
    :'wedding', :'rina', :'wedding'),
  '42501', null, 'authenticated ditolak memanggil rpc_write_audit_log'
);
select throws_ok(
  $$select * from public.rpc_list_orphan_wedding_files(60, 10)$$,
  '42501', null, 'authenticated ditolak memanggil rpc_list_orphan_wedding_files'
);
select throws_ok(
  format($$insert into public.audit_logs (wedding_id, actor_type, action) values (%L, 'user', 'manual')$$,
    :'wedding'),
  '42501', null, 'klien tidak bisa insert langsung ke audit_logs'
);

-- 2. service_role dapat menulis audit_logs dan membaca orphan storage files
select tests.logout();
insert into storage.objects (bucket_id, name, created_at)
values (
  'wedding-files',
  :'wedding' || '/planning/00000000-0000-4000-8000-000000000001/orphan-gc-test.pdf',
  now() - interval '2 hours'
);

set local role service_role;
select lives_ok(
  format($$select public.rpc_write_audit_log(%L, 'user', %L, 'wedding.exported', 'wedding', %L, '{"format":"json"}'::jsonb)$$,
    :'wedding', :'rina', :'wedding'),
  'service_role dapat menulis audit_logs lewat wrapper RPC'
);
select lives_ok(
  format($$select public.rpc_write_audit_log(null, 'user', %L, 'wedding.deleted_permanently', 'wedding', %L, '{"deletedStorageObjects":3}'::jsonb)$$,
    :'rina', :'wedding'),
  'audit_logs menerima wedding_id = null (pasca hapus permanen)'
);
select is(
  (select count(*) from public.rpc_list_orphan_wedding_files(60, 50)
   where path = :'wedding' || '/planning/00000000-0000-4000-8000-000000000001/orphan-gc-test.pdf')::int,
  1,
  'service_role menemukan objek yatim wedding-files lewat rpc_list_orphan_wedding_files'
);
reset role;

-- 3. Append-only: UPDATE dan DELETE ditolak oleh trigger
select throws_ok(
  $$update public.audit_logs set action = 'tampered'$$,
  '42501', 'audit_logs_append_only',
  'audit_logs menolak UPDATE (append-only)'
);
select throws_ok(
  $$delete from public.audit_logs$$,
  '42501', 'audit_logs_append_only',
  'audit_logs menolak DELETE (append-only)'
);

-- 4. RLS select hanya untuk owner wedding terkait
select tests.login(:'rina');
select is(
  (select count(*) from public.audit_logs where wedding_id = :'wedding')::int,
  1,
  'owner membaca audit_logs milik wedding-nya'
);
select is(
  (select count(*) from public.audit_logs where wedding_id is null)::int,
  0,
  'baris sistem (wedding_id null) tidak bocor ke klien'
);

select tests.login(:'collab');
select is(
  (select count(*) from public.audit_logs)::int,
  0,
  'kolaborator non-owner tidak membaca audit_logs'
);

select tests.login(:'luar');
select is(
  (select count(*) from public.audit_logs)::int,
  0,
  'tenant lain tidak membaca audit_logs'
);

select tests.logout();
select * from finish();
rollback;
