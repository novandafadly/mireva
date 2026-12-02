begin;
select plan(15);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_user('panitia@example.com') as panitia \gset
select tests.create_user('viewer@example.com') as viewer \gset
select tests.create_user('luar@example.com') as luar \gset

select tests.create_wedding(:'rina') as wedding \gset
select tests.create_wedding(:'luar', 'Wedding Lain') as other_wedding \gset
select tests.add_collaborator(:'wedding', :'panitia', '{"registry": "edit", "invitation": "edit"}');
select tests.add_collaborator(:'wedding', :'viewer', '{"registry": "view"}');

-- Buat undangan terbit untuk slug pengujian
select tests.login(:'rina');
insert into public.invitations (wedding_id, slug, status, published_at)
values (:'wedding', 'rina-kado-test', 'published', now());

-- 1. Owner membuat item whole & fund
select lives_ok(
  format($$insert into public.registry_items (wedding_id, title, mode, target_amount) values (%L, 'Mesin Kopi', 'whole', 2500000)$$, :'wedding'),
  'owner dapat menambah item wishlist whole'
);
select lives_ok(
  format($$insert into public.registry_items (wedding_id, title, mode, target_amount) values (%L, 'Dana Bulan Madu', 'fund', 10000000)$$, :'wedding'),
  'owner dapat menambah item wishlist fund'
);

select id as whole_item from public.registry_items where wedding_id = :'wedding' and mode = 'whole' \gset
select id as fund_item from public.registry_items where wedding_id = :'wedding' and mode = 'fund' \gset

-- 2. Viewer tidak bisa menambah item; tenant lain tidak melihat item
select tests.login(:'viewer');
select is((select count(*) from public.registry_items where wedding_id = :'wedding')::int, 2, 'viewer melihat item wishlist');
select throws_ok(
  format($$insert into public.registry_items (wedding_id, title, mode) values (%L, 'Gagal', 'whole')$$, :'wedding'),
  '42501', null, 'viewer ditolak menambah item wishlist'
);

select tests.login(:'luar');
select is((select count(*) from public.registry_items where wedding_id = :'wedding')::int, 0, 'tenant lain tidak melihat item wishlist');

-- 3. Anon & authenticated ditolak memanggil rpc_claim_registry_item langsung
select tests.login_anon();
select throws_ok(
  format($$select public.rpc_claim_registry_item('rina-kado-test', %L, 'Budi', null, null, '', '', false, 168)$$, :'whole_item'),
  '42501', null, 'anon ditolak memanggil rpc_claim_registry_item'
);

select tests.login(:'rina');
select throws_ok(
  format($$select public.rpc_claim_registry_item('rina-kado-test', %L, 'Budi', null, null, '', '', false, 168)$$, :'whole_item'),
  '42501', null, 'authenticated ditolak memanggil rpc_claim_registry_item'
);

-- 4. service_role klaim item whole -> sukses; klaim ganda -> ditolak
select tests.logout();
set local role service_role;
select lives_ok(
  format($$select public.rpc_claim_registry_item('rina-kado-test', %L, 'Tamu A', null, null, '', '', false, 168)$$, :'whole_item'),
  'klaim pertama item whole berhasil'
);
select throws_ok(
  format($$select public.rpc_claim_registry_item('rina-kado-test', %L, 'Tamu B', null, null, '', '', false, 168)$$, :'whole_item'),
  'P0001', 'item_already_claimed',
  'klaim ganda item whole ditolak'
);

-- 5. Klaim fund: dalam target berhasil, melebihi target ditolak
select lives_ok(
  format($$select public.rpc_claim_registry_item('rina-kado-test', %L, 'Tamu C', 6000000, null, '', '', false, 168)$$, :'fund_item'),
  'klaim fund pertama (6 jt / 10 jt) berhasil'
);
select throws_ok(
  format($$select public.rpc_claim_registry_item('rina-kado-test', %L, 'Tamu D', 5000000, null, '', '', false, 168)$$, :'fund_item'),
  'P0001', 'amount_exceeds_target',
  'klaim fund melebihi target_amount ditolak'
);

-- 6. Klaim kedaluwarsa diabaikan sehingga item dapat diklaim lagi
reset role;
update public.registry_claims
set expires_at = now() - interval '1 hour'
where item_id = :'whole_item';

set local role service_role;
select is(public.rpc_expire_registry_claims(), 1, 'rpc_expire_registry_claims menandai 1 klaim kedaluwarsa');
select lives_ok(
  format($$select public.rpc_claim_registry_item('rina-kado-test', %L, 'Tamu E', null, null, '', '', false, 168)$$, :'whole_item'),
  'klaim baru pada item whole berhasil setelah klaim lama kedaluwarsa'
);
reset role;

select id as active_whole_claim from public.registry_claims
where item_id = :'whole_item' and status = 'pending' \gset

-- 7. Owner konfirmasi klaim -> tepat 1 baris gifts (source = 'registry'), idempoten bila dipanggil lagi
select tests.login(:'rina');
select lives_ok(
  format($$select public.rpc_confirm_registry_claim(%L, %L)$$, :'wedding', :'active_whole_claim'),
  'owner dapat mengonfirmasi klaim menjadi gifts'
);
select public.rpc_confirm_registry_claim(:'wedding', :'active_whole_claim');
select is(
  (select count(*) from public.gifts where wedding_id = :'wedding' and source = 'registry')::int,
  1,
  'konfirmasi klaim membuat tepat satu baris gifts (idempoten)'
);

select tests.logout();
select * from finish();
rollback;
