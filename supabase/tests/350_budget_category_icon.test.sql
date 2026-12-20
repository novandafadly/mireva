begin;
select plan(6);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_wedding(:'rina') as wedding \gset

select has_column('public', 'budget_categories', 'icon', 'kolom ikon kategori ada');
select col_is_null('public', 'budget_categories', 'icon', 'ikon boleh kosong');

select tests.login(:'rina');
select lives_ok(
  format($$insert into public.budget_categories (wedding_id, name) values (%L, 'Tanpa ikon')$$, :'wedding'),
  'kategori tanpa ikon tetap diterima'
);
select lives_ok(
  format($$insert into public.budget_categories (wedding_id, name, icon) values (%L, 'Dengan ikon', 'bunga-2')$$, :'wedding'),
  'kunci ikon yang bentuknya benar diterima'
);
select throws_ok(
  format($$insert into public.budget_categories (wedding_id, name, icon) values (%L, 'Ikon rusak', 'Bunga Mawar')$$, :'wedding'),
  '23514', null, 'kunci ikon dengan huruf besar dan spasi ditolak'
);
select throws_ok(
  format($$insert into public.budget_categories (wedding_id, name, icon) values (%L, 'Ikon panjang', %L)$$, :'wedding', repeat('a', 41)),
  '23514', null, 'kunci ikon lebih dari 40 karakter ditolak'
);

select * from finish();
rollback;
