begin;
select plan(13);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_user('panitia@example.com') as panitia \gset
select tests.create_user('luar@example.com') as luar \gset

select tests.create_wedding(:'rina') as wedding \gset
select tests.add_collaborator(:'wedding', :'panitia', '{"planning": "edit", "budget": "view"}');

-- 1. anon ditolak membaca notifications & memanggil wrapper RPC
select tests.login_anon();
select throws_ok('select count(*) from public.notifications', '42501', null, 'anon ditolak membaca notifications');
select throws_ok(
  format($$select * from public.rpc_enqueue_notification(%L, %L, 'k1', 'email', 'payment_due', 'Tagihan', 'Isi')$$,
    :'wedding', :'rina'),
  '42501', null, 'anon ditolak memanggil rpc_enqueue_notification'
);

-- 2. authenticated tidak bisa insert langsung atau panggil RPC service_role
select tests.login(:'rina');
select throws_ok(
  format($$insert into public.notifications (wedding_id, user_id, dedupe_key, channel, kind, title) values (%L, %L, 'manual', 'email', 'system', 'X')$$,
    :'wedding', :'rina'),
  '42501', null, 'klien tidak bisa insert langsung ke notifications'
);
select throws_ok(
  format($$select * from public.rpc_enqueue_notification(%L, %L, 'k2', 'email', 'payment_due', 'Tagihan', 'Isi')$$,
    :'wedding', :'rina'),
  '42501', null, 'authenticated ditolak memanggil rpc_enqueue_notification'
);
select throws_ok(
  $$select public.rpc_mark_notification_delivery(gen_random_uuid(), 'sent', null)$$,
  '42501', null, 'authenticated ditolak memanggil rpc_mark_notification_delivery'
);

-- 3. service_role membuat notifikasi idempoten via dedupe_key
select tests.logout();
set local role service_role;
select is(
  (select inserted from public.rpc_enqueue_notification(
    :'wedding', :'panitia', 'pay:due:2026-12-02:item-1', 'email', 'payment_due',
    'DP Katering jatuh tempo', 'Segera bayar DP Katering'
  )),
  true,
  'rpc_enqueue_notification menyisipkan notifikasi baru dengan inserted = true'
);
select is(
  (select inserted from public.rpc_enqueue_notification(
    :'wedding', :'panitia', 'pay:due:2026-12-02:item-1', 'email', 'payment_due',
    'DP Katering jatuh tempo', 'Duplikat'
  )),
  false,
  'dedupe_key yang sama bersifat idempoten (inserted = false, tidak duplikat)'
);
select id as notif_id from public.notifications where dedupe_key = 'pay:due:2026-12-02:item-1' \gset
select lives_ok(
  format($$select public.rpc_mark_notification_delivery(%L, 'sent', null)$$, :'notif_id'),
  'service_role dapat memperbarui status kirim notifikasi'
);
reset role;

-- 4. RLS select & update read_at
select tests.login(:'panitia');
select is(
  (select count(*) from public.notifications where id = :'notif_id')::int,
  1,
  'penerima notifikasi dapat membaca notifikasi miliknya'
);
select lives_ok(
  format($$update public.notifications set read_at = now() where id = %L$$, :'notif_id'),
  'penerima dapat menandai read_at'
);
select throws_ok(
  format($$update public.notifications set title = 'hacked' where id = %L$$, :'notif_id'),
  '42501', null, 'penerima tidak boleh mengubah kolom selain read_at'
);

select tests.login(:'rina');
select is(
  (select count(*) from public.notifications where id = :'notif_id')::int,
  1,
  'owner dapat melihat riwayat notifikasi wedding miliknya'
);

select tests.login(:'luar');
select is(
  (select count(*) from public.notifications)::int,
  0,
  'tenant lain tidak dapat membaca notifikasi wedding lain'
);

select tests.logout();
select * from finish();
rollback;
