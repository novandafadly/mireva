begin;
select plan(9);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_wedding(:'rina') as wedding \gset
select tests.create_wedding(:'rina', 'Wedding Free') as free_wedding \gset

-- Wedding free: tanpa template premium. Wedding beta: boleh.
update public.weddings set plan = 'free',
  limits = (select limits from public.plans where key = 'free') where id = :'free_wedding';

select tests.login(:'rina');
select throws_ok(
  format($$insert into public.invitations (wedding_id, slug, template_key) values (%L, 'free-satu', 'adat-anggun')$$, :'free_wedding'),
  '42501', 'premium_template_required', 'free: membuat undangan dengan template premium ditolak');
select lives_ok(
  format($$insert into public.invitations (wedding_id, slug, template_key) values (%L, 'free-dua', 'kertas-klasik')$$, :'free_wedding'),
  'free: template gratis boleh');
select throws_ok(
  format($$update public.invitations set template_key = 'daun-botani' where wedding_id = %L$$, :'free_wedding'),
  '42501', 'premium_template_required', 'free: memilih template premium lewat panggilan langsung ditolak');
select throws_ok(
  format($$update public.invitations set template_key = 'sinema-hangat' where wedding_id = %L$$, :'free_wedding'),
  '42501', 'premium_template_required', 'free: sinema-hangat ditolak untuk paket gratis');
select lives_ok(
  format($$update public.invitations set template_key = 'minimalis-modern' where wedding_id = %L$$, :'free_wedding'),
  'free: berganti ke template gratis lain boleh');

select lives_ok(
  format($$insert into public.invitations (wedding_id, slug, template_key) values (%L, 'beta-satu', 'sinema-hangat')$$, :'wedding'),
  'beta: sinema-hangat boleh dipilih');
select lives_ok(
  format($$update public.invitations set template_key = 'senja-terakota' where wedding_id = %L$$, :'wedding'),
  'beta: template premium lain tetap boleh');
select tests.logout();

-- Turun paket: undangan yang sudah memakai template premium tetap bisa diedit tanpa mengubah template.
update public.weddings set plan = 'free',
  limits = (select limits from public.plans where key = 'free') where id = :'wedding';
select tests.login(:'rina');
select lives_ok(
  format($$update public.invitations set status = 'published' where wedding_id = %L$$, :'wedding'),
  'turun paket: menyimpan tanpa mengubah template tetap boleh');
select throws_ok(
  format($$update public.invitations set template_key = 'adat-anggun' where wedding_id = %L$$, :'wedding'),
  '42501', 'premium_template_required', 'turun paket: berganti ke template premium lain ditolak');
select tests.logout();

select * from finish();
rollback;
