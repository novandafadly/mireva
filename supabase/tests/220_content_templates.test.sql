begin;
select plan(11);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_user('viewer@example.com') as viewer \gset
select tests.create_user('luar@example.com') as luar \gset

select tests.create_wedding(:'rina') as wedding \gset
select tests.add_collaborator(:'wedding', :'viewer', '{"planning": "view"}');

-- 1. anon ditolak membaca content_templates
select tests.login_anon();
select throws_ok('select count(*) from public.content_templates', '42501', null, 'anon ditolak membaca content_templates');

-- 2. authenticated membaca 8 template adat, semuanya berstatus draft awal (D-023)
select tests.login(:'rina');
select is((select count(*) from public.content_templates)::int, 8, 'terdapat 8 template adat awal');
select is(
  (select count(*) from public.content_templates where review_status = 'draft' and needs_review = true)::int,
  8,
  'seluruh template awal berstatus draft dan needs_review = true'
);

-- 3. Klien tidak bisa mengubah review_status atau memanggil rpc_mark_template_reviewed
select throws_ok(
  $$update public.content_templates set review_status = 'reviewed', needs_review = false where custom_key = 'jawa'$$,
  '42501', null, 'klien tidak boleh mengubah review_status secara langsung'
);
select throws_ok(
  $$select public.rpc_mark_template_reviewed('jawa', 'Reviewer Palsu')$$,
  '42501', null, 'authenticated ditolak memanggil rpc_mark_template_reviewed'
);

-- 4. Impor item adat ke checklist bersifat idempoten dan mewarisi needs_review = true saat draft
select cmp_ok(
  public.rpc_import_custom_template(:'wedding', 'sunda'),
  '>=', 3,
  'owner dapat mengimpor item template adat sunda ke checklist'
);
select is(
  public.rpc_import_custom_template(:'wedding', 'sunda'),
  0,
  'impor ulang template yang sama bersifat idempoten (0 baris baru)'
);
select is(
  (select count(*) from public.checklist_items where wedding_id = :'wedding' and template_key like 'adat:sunda:%' and needs_review = false)::int,
  0,
  'item checklist hasil impor template draft menandai needs_review = true'
);

-- 5. Viewer tidak bisa mengimpor template ke checklist
select tests.login(:'viewer');
select throws_ok(
  format($$select public.rpc_import_custom_template(%L, 'jawa')$$, :'wedding'),
  '42501', null, 'viewer planning ditolak mengimpor template adat'
);

-- 6. service_role reviewer dapat menandai template sebagai reviewed
select tests.logout();
set local role service_role;
select lives_ok(
  $$select public.rpc_mark_template_reviewed('jawa', 'Tim Reviewer Adat Jawa')$$,
  'service_role dapat menandai template sebagai reviewed'
);
reset role;

select tests.login(:'rina');
select is(
  (select review_status from public.content_templates where custom_key = 'jawa'),
  'reviewed',
  'status review template jawa berubah menjadi reviewed setelah tanda tangan reviewer'
);

select tests.logout();
select * from finish();
rollback;
