begin;
select plan(36);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_user('collab@example.com') as collab \gset
select tests.create_user('luar@example.com') as luar \gset
select tests.create_wedding(:'rina') as wedding \gset
select tests.create_wedding(:'luar', 'Wedding Lain') as other_wedding \gset
select tests.add_collaborator(:'wedding', :'collab', '{"budget": "edit"}');

-- Wedding uji dipaksa ke paket free (simulasi paywall aktif).
update public.weddings set plan = 'free',
  limits = (select limits from public.plans where key = 'free') where id = :'wedding';

-- 1. Saklar paywall: default mati => wedding baru 'beta'; hidup => 'free'
select is((select plan from public.weddings where id = :'other_wedding'), 'beta',
  'paywall mati: wedding baru memakai paket beta');
update private.platform_settings set value = 'true' where key = 'paywall_enabled';
select tests.create_wedding(:'rina', 'Wedding Free') as free_wedding \gset
select is((select plan from public.weddings where id = :'free_wedding'), 'free',
  'paywall hidup: wedding baru memakai paket free');
update private.platform_settings set value = 'false' where key = 'paywall_enabled';
select is((select plan from public.weddings where id = :'other_wedding'), 'beta',
  'grandfathering: wedding beta lama tidak berubah');
select is(private.wedding_limit(:'other_wedding', 'album.max_photos'), 500,
  'wedding beta mendapat kuota album');

-- 2. Pembuatan tagihan hanya oleh owner, harga dari server
select tests.login(:'collab');
select throws_ok(
  format($$select public.rpc_create_order(%L, 'plan', 'paid', 1, 'fake')$$, :'wedding'),
  '42501', null, 'kolaborator tidak bisa membuat tagihan');
select tests.login(:'luar');
select throws_ok(
  format($$select public.rpc_create_order(%L, 'plan', 'paid', 1, 'fake')$$, :'wedding'),
  '42501', null, 'orang luar tidak bisa membuat tagihan');
select tests.login_anon();
select throws_ok(
  format($$select public.rpc_create_order(%L, 'plan', 'paid', 1, 'fake')$$, :'wedding'),
  '42501', null, 'anon tidak bisa membuat tagihan');

select tests.login(:'rina');
select (public.rpc_create_order(:'wedding', 'plan', 'paid', 1, 'fake')) ->> 'provider_order_id' as po \gset
select is(
  (select amount_idr from public.orders where provider_order_id = :'po'), 149000::bigint,
  'harga paket diambil dari katalog, bukan dari klien');
select throws_ok(
  format($$select public.rpc_create_order(%L, 'plan', 'beta', 1, 'fake')$$, :'wedding'),
  'P0001', 'plan_not_purchasable', 'hanya paket paid yang bisa dibeli');
select throws_ok(
  format($$select public.rpc_create_order(%L, 'addon', 'storage_1gb', 1, 'fake')$$, :'wedding'),
  'P0001', 'addon_requires_paid_plan', 'add-on butuh paket paid');
select throws_ok(
  format($$select public.rpc_create_order(%L, 'plan', 'paid', 1, 'stripe')$$, :'wedding'),
  'P0001', 'invalid_provider', 'provider tak dikenal ditolak');
select is((select count(*)::int from public.orders), 1, 'owner membaca tagihan miliknya');
select throws_ok(
  format($$insert into public.orders (wedding_id, kind, plan_key, amount_idr, provider, provider_order_id)
           values (%L, 'plan', 'paid', 1, 'fake', 'MIR-HACKED00')$$, :'wedding'),
  '42501', null, 'klien tidak bisa insert langsung ke orders');
select throws_ok(
  format($$update public.orders set status = 'paid' where provider_order_id = %L$$, :'po'),
  '42501', null, 'klien tidak bisa menandai tagihan lunas');
select throws_ok(
  format($$update public.weddings set plan = 'paid' where id = %L$$, :'wedding'),
  '42501', 'plan_and_limits_are_server_managed', 'klien tidak bisa mengubah plan');
select throws_ok(
  $$select * from public.payment_events$$, '42501', null, 'klien tidak bisa membaca payment_events');
select throws_ok(
  format($$select public.rpc_apply_payment_event('fake', 'k0', %L, 149000, 'paid')$$, :'po'),
  '42501', null, 'klien tidak bisa menerapkan event pembayaran');

select tests.login(:'collab');
select is((select count(*)::int from public.orders), 0, 'kolaborator tidak melihat tagihan');
select tests.login(:'luar');
select is((select count(*)::int from public.orders), 0, 'orang luar tidak melihat tagihan');
select tests.logout();

-- 3. Webhook: urutan, idempoten, anti-regresi
set local role service_role;
select is(public.rpc_apply_payment_event('fake', 'e1', 'MIR-TIDAKADA', 149000, 'paid'),
  'unknown_order', 'order tak dikenal dicatat tanpa efek');
select is(public.rpc_apply_payment_event('fake', 'e2', :'po', 1000, 'paid'),
  'amount_mismatch', 'nominal tidak cocok ditolak');
select is((select plan from public.weddings where id = :'wedding'), 'free',
  'nominal salah tidak menaikkan paket');
select is(public.rpc_apply_payment_event('fake', 'e3', :'po', 149000, 'paid'),
  'applied', 'pembayaran valid diterapkan');
select is((select plan from public.weddings where id = :'wedding'), 'paid', 'paket naik ke paid');
select is(private.wedding_limit(:'wedding', 'guests.max'), 500, 'limit dihitung ulang di server');
select is(private.wedding_limit(:'wedding', 'album.max_photos'), 500, 'kuota album paket paid');
select is(public.rpc_apply_payment_event('fake', 'e3', :'po', 149000, 'paid'),
  'duplicate', 'replay event yang sama tidak menggandakan');
select is(public.rpc_apply_payment_event('fake', 'e4', :'po', 149000, 'paid'),
  'noop', 'event paid kedua dengan kunci berbeda tidak berefek');
select is(public.rpc_apply_payment_event('fake', 'e5', :'po', 149000, 'pending'),
  'ignored_regression', 'pending setelah paid tidak menurunkan status');
select is(public.rpc_apply_payment_event('fake', 'e6', :'po', 149000, 'expired'),
  'ignored_regression', 'expired setelah paid diabaikan');
select is((select status from public.orders where provider_order_id = :'po'), 'paid',
  'status akhir tetap paid');

-- 4. Add-on menambah limit dan ikut hilang saat refund
reset role;
select tests.login(:'rina');
select (public.rpc_create_order(:'wedding', 'addon', 'storage_1gb', 2, 'fake')) ->> 'provider_order_id' as po2 \gset
select is((select amount_idr from public.orders where provider_order_id = :'po2'), 58000::bigint,
  'harga add-on = katalog x jumlah');
select tests.logout();
set local role service_role;
select public.rpc_apply_payment_event('fake', 'a1', :'po2', 58000, 'paid');
select is(private.wedding_limit(:'wedding', 'album.max_storage_mb'), 2048 + 2048,
  'add-on 2 x 1 GB menambah kuota storage');
select public.rpc_apply_payment_event('fake', 'a2', :'po2', 58000, 'refunded');
select is(private.wedding_limit(:'wedding', 'album.max_storage_mb'), 2048,
  'refund add-on mengembalikan kuota');
select is(public.rpc_apply_payment_event('fake', 'a3', :'po2', 58000, 'paid'),
  'ignored_regression', 'refunded tidak bisa kembali paid');
reset role;

select ok(
  (select count(*) from public.audit_logs where wedding_id = :'wedding' and action like 'billing.%') >= 3,
  'transaksi billing tercatat di audit_logs');

select * from finish();
rollback;
