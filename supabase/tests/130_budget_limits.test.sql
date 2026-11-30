begin;
select plan(8);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_wedding(:'rina') as wedding \gset
insert into public.budget_categories (wedding_id, name) values (:'wedding', 'Katering')
returning id as category \gset
insert into public.budget_items (wedding_id, category_id, name)
values (:'wedding', :'category', 'Katering') returning id as item \gset

-- Batas atas menjaga jumlah tetap di dalam integer aman JavaScript (D-010).
select tests.login(:'rina');
select lives_ok(
  format($$update public.budget_items set estimated_amount = 1000000000000 where id = %L$$, :'item'),
  'estimasi sampai satu triliun diterima'
);
select throws_ok(
  format($$update public.budget_items set estimated_amount = 1000000000001 where id = %L$$, :'item'),
  '23514', null, 'estimasi di atas satu triliun ditolak'
);
select lives_ok(
  format($$update public.budget_items set pricing_mode = 'per_pax', unit_price = 100000000,
             pax_basis = 'guest_estimate' where id = %L$$, :'item'),
  'harga per orang sampai seratus juta diterima'
);
select throws_ok(
  format($$update public.budget_items set unit_price = 100000001 where id = %L$$, :'item'),
  '23514', null, 'harga per orang di atas seratus juta ditolak'
);
select throws_ok(
  format($$update public.budget_items set pax_manual = 20001 where id = %L$$, :'item'),
  '23514', null, 'jumlah orang di atas 20.000 ditolak'
);
select throws_ok(
  format($$insert into public.payments (wedding_id, budget_item_id, label, amount)
           values (%L, %L, 'X', 1000000000001)$$, :'wedding', :'item'),
  '23514', null, 'pembayaran di atas satu triliun ditolak'
);
select throws_ok(
  format($$update public.weddings set total_budget = 1000000000001 where id = %L$$, :'wedding'),
  '23514', null, 'total anggaran di atas satu triliun ditolak'
);
select throws_ok(
  format($$update public.weddings set guest_estimate = 20001 where id = %L$$, :'wedding'),
  '23514', null, 'perkiraan tamu di atas 20.000 ditolak'
);

select * from finish();
rollback;
