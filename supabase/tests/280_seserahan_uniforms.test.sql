begin;
select plan(19);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_user('sere@example.com') as sere \gset
select tests.create_user('both@example.com') as both_user \gset
select tests.create_user('view@example.com') as viewer \gset
select tests.create_user('luar@example.com') as luar \gset
select tests.create_wedding(:'rina') as wedding \gset
select tests.create_wedding(:'luar', 'Wedding Lain') as other_wedding \gset
select tests.add_collaborator(:'wedding', :'sere', '{"seserahan": "edit"}');
select tests.add_collaborator(:'wedding', :'both_user', '{"seserahan": "edit", "budget": "edit"}');
select tests.add_collaborator(:'wedding', :'viewer', '{"seserahan": "view"}');

insert into public.budget_categories (wedding_id, name) values (:'wedding', 'Seserahan') returning id as cat \gset
insert into public.budget_items (wedding_id, category_id, name) values (:'wedding', :'cat', 'Tas')
returning id as bitem \gset
insert into public.budget_categories (wedding_id, name) values (:'other_wedding', 'Lain') returning id as ocat \gset
insert into public.budget_items (wedding_id, category_id, name) values (:'other_wedding', :'ocat', 'Item Lain')
returning id as obitem \gset

select tests.login(:'sere');
insert into public.seserahan_items (wedding_id, name, estimated_amount) values (:'wedding', 'Mukena', 500000)
returning id as item \gset
select ok(true, 'seserahan:edit boleh membuat item');
select lives_ok(
  format($$update public.seserahan_items set status = 'bought' where id = %L$$, :'item'),
  'seserahan:edit boleh mengubah status');
select throws_ok(
  format($$insert into public.seserahan_items (wedding_id, name, budget_item_id) values (%L, 'Sepatu', %L)$$, :'wedding', :'bitem'),
  '42501', 'budget_edit_required', 'menautkan anggaran saat membuat butuh budget:edit');
select throws_ok(
  format($$update public.seserahan_items set budget_item_id = %L where id = %L$$, :'bitem', :'item'),
  '42501', 'budget_edit_required', 'menautkan anggaran saat mengubah butuh budget:edit');
select throws_ok(
  format($$insert into public.seserahan_items (wedding_id, name, status) values (%L, 'X', 'hilang')$$, :'wedding'),
  '23514', null, 'status tidak dikenal ditolak');
select throws_ok(
  format($$insert into public.seserahan_items (wedding_id, name, photo_path) values (%L, 'X', %L)$$, :'wedding', :'other_wedding' || '/seserahan/a.jpg'),
  '23514', null, 'path foto harus di folder wedding dan modul seserahan');
select throws_ok(
  format($$insert into public.seserahan_items (wedding_id, name) values (%L, 'X')$$, :'other_wedding'),
  '42501', null, 'menulis ke wedding lain ditolak RLS');

select tests.login(:'both_user');
select lives_ok(
  format($$update public.seserahan_items set budget_item_id = %L where id = %L$$, :'bitem', :'item'),
  'seserahan:edit + budget:edit boleh menautkan anggaran');
select throws_ok(
  format($$update public.seserahan_items set budget_item_id = %L where id = %L$$, :'obitem', :'item'),
  '23503', null, 'tautan ke item anggaran wedding lain ditolak FK komposit');

select tests.login(:'sere');
select lives_ok(
  format($$update public.seserahan_items set status = 'packed' where id = %L$$, :'item'),
  'item bertaut: seserahan:edit tetap boleh mengubah kolom lain');
select lives_ok(
  format($$update public.seserahan_items set budget_item_id = null where id = %L$$, :'item'),
  'melepas tautan cukup dengan seserahan:edit');

-- Seragam
insert into public.uniform_people (wedding_id, name, role, size) values (:'wedding', 'Sinta', 'Among tamu', 'M');
select ok(true, 'seserahan:edit boleh menambah orang seragam');
select throws_ok(
  format($$insert into public.uniform_people (wedding_id, name, status) values (%L, 'Y', 'x')$$, :'wedding'),
  '23514', null, 'status seragam tidak dikenal ditolak');

select tests.login(:'viewer');
select is((select count(*)::int from public.seserahan_items) + (select count(*)::int from public.uniform_people), 2,
  'izin view boleh membaca');
select throws_ok(
  format($$insert into public.uniform_people (wedding_id, name) values (%L, 'Z')$$, :'wedding'),
  '42501', null, 'izin view tidak boleh menambah');

select tests.login(:'luar');
select is((select count(*)::int from public.seserahan_items) + (select count(*)::int from public.uniform_people), 0,
  'tenant lain tidak melihat data');

select tests.login_anon();
select throws_ok('select count(*) from public.seserahan_items', '42501', null, 'anon ditolak');
select tests.logout();

-- Batas per wedding
insert into public.uniform_people (wedding_id, name)
select :'wedding', 'P' || n from generate_series(1, 299) n;
select throws_ok(
  format($$insert into public.uniform_people (wedding_id, name) values (%L, 'lebih')$$, :'wedding'),
  'P0001', 'uniform_person_limit', 'maksimal 300 orang seragam per wedding');

-- Hapus item anggaran melepas tautan, bukan menghapus item seserahan
select tests.login(:'both_user');
update public.seserahan_items set budget_item_id = :'bitem' where id = :'item';
delete from public.budget_items where id = :'bitem';
select is((select budget_item_id from public.seserahan_items where id = :'item'), null,
  'hapus item anggaran melepas tautan seserahan');
select tests.logout();

select * from finish();
rollback;
