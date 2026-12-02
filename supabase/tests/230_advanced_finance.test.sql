begin;
select plan(13);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_user('viewer@example.com') as viewer \gset
select tests.create_user('freeuser@example.com') as freeuser \gset
select tests.create_user('luar@example.com') as luar \gset

select tests.create_wedding(:'rina') as wedding \gset
select tests.create_wedding(:'freeuser', 'Wedding Gratis') as free_wedding \gset
select tests.create_wedding(:'luar', 'Wedding Lain') as other_wedding \gset
select tests.add_collaborator(:'wedding', :'viewer', '{"budget": "view"}');

-- Matikan finance.advanced pada free_wedding (simulasi paket gratis)
update public.weddings
set limits = jsonb_set(limits, '{finance.advanced}', 'false'::jsonb)
where id = :'free_wedding';

-- Siapkan 1 kategori & 1 item anggaran pada wedding utama
select tests.login(:'rina');
insert into public.budget_categories (wedding_id, name) values (:'wedding', 'Katering') returning id as cat_id \gset
insert into public.budget_items (wedding_id, category_id, name, pricing_mode, estimated_amount)
values (:'wedding', :'cat_id', 'Buffet Utama', 'fixed', 50000000) returning id as item_id \gset

-- 1. Wedding tanpa entitlement finance.advanced ditolak mengakses tabel keuangan lanjutan
select tests.login(:'freeuser');
select throws_ok(
  format($$insert into public.parties (wedding_id, name, role) values (%L, 'Keluarga A', 'bride_family')$$, :'free_wedding'),
  '42501', null, 'wedding tanpa entitlement finance.advanced ditolak menambah party'
);

-- 2. Owner ber-entitlement dapat menambah pihak (parties), kontribusi, simulasi, dan tabungan
select tests.login(:'rina');
select lives_ok(
  format($$insert into public.parties (wedding_id, name, role) values (%L, 'Keluarga Rina', 'bride_family')$$, :'wedding'),
  'owner dapat menambah party pertama'
);
select lives_ok(
  format($$insert into public.parties (wedding_id, name, role) values (%L, 'Keluarga Dimas', 'groom_family')$$, :'wedding'),
  'owner dapat menambah party kedua'
);

select id as party_a from public.parties where wedding_id = :'wedding' and role = 'bride_family' \gset
select id as party_b from public.parties where wedding_id = :'wedding' and role = 'groom_family' \gset

-- 3. rpc_set_budget_item_shares menolak total != 10000 bp dan menerima tepat 10000 bp
select throws_ok(
  format($$select public.rpc_set_budget_item_shares(%L, %L, jsonb_build_array(jsonb_build_object('party_id', %L, 'share_bps', 6000), jsonb_build_object('party_id', %L, 'share_bps', 3000)))$$,
    :'wedding', :'item_id', :'party_a', :'party_b'),
  '23514', 'shares_must_equal_10000_bps',
  'pembagian share != 10000 basis poin ditolak'
);

select lives_ok(
  format($$select public.rpc_set_budget_item_shares(%L, %L, jsonb_build_array(jsonb_build_object('party_id', %L, 'share_bps', 6000), jsonb_build_object('party_id', %L, 'share_bps', 4000)))$$,
    :'wedding', :'item_id', :'party_a', :'party_b'),
  'pembagian share tepat 10000 basis poin diterima'
);

select is(
  (select sum(share_bps)::int from public.budget_item_shares where budget_item_id = :'item_id'),
  10000,
  'total share_bps tersimpan tepat 10000'
);

-- 4. Kontribusi, simulasi tamu, dan tabungan
select lives_ok(
  format($$insert into public.contributions (wedding_id, party_id, amount, contributed_at) values (%L, %L, 20000000, date '2026-12-01')$$,
    :'wedding', :'party_a'),
  'owner dapat mencatat kontribusi pihak'
);
select lives_ok(
  format($$insert into public.guest_simulations (wedding_id, label, simulated_pax) values (%L, 'Skenario Intimate', 150)$$, :'wedding'),
  'owner dapat membuat simulasi tamu'
);
select lives_ok(
  format($$insert into public.savings_goals (wedding_id, title, target_amount) values (%L, 'Tabungan Gedung', 40000000)$$, :'wedding'),
  'owner dapat membuat target tabungan'
);
select id as goal_id from public.savings_goals where wedding_id = :'wedding' \gset
select lives_ok(
  format($$insert into public.savings_deposits (wedding_id, goal_id, party_id, amount, deposited_at) values (%L, %L, %L, 5000000, date '2026-12-02')$$,
    :'wedding', :'goal_id', :'party_b'),
  'owner dapat mencatat setoran tabungan'
);

-- 5. Viewer hanya bisa membaca, tidak bisa menulis; tenant lain tidak melihat data
select tests.login(:'viewer');
select is((select count(*) from public.parties where wedding_id = :'wedding')::int, 2, 'budget viewer dapat melihat parties');
select throws_ok(
  format($$insert into public.guest_simulations (wedding_id, label, simulated_pax) values (%L, 'Gagal', 100)$$, :'wedding'),
  '42501', null, 'budget viewer ditolak menambah simulasi'
);

select tests.login(:'luar');
select is((select count(*) from public.parties where wedding_id = :'wedding')::int, 0, 'tenant lain tidak melihat parties wedding lain');

select tests.logout();
select * from finish();
rollback;
