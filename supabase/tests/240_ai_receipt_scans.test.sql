begin;
select plan(11);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_user('viewer@example.com') as viewer \gset
select tests.create_user('luar@example.com') as luar \gset

select tests.create_wedding(:'rina') as wedding \gset
select tests.add_collaborator(:'wedding', :'viewer', '{"budget": "view"}');

-- Tetapkan kuota AI eksplisit 1000 token/bulan untuk pengujian
update public.weddings
set limits = jsonb_set(limits, '{ai.monthly_tokens}', '1000'::jsonb)
where id = :'wedding';

-- 1. anon ditolak mengakses receipt_scans & ai_usage
select tests.login_anon();
select throws_ok('select count(*) from public.receipt_scans', '42501', null, 'anon ditolak membaca receipt_scans');
select throws_ok('select count(*) from public.ai_usage', '42501', null, 'anon ditolak membaca ai_usage');

-- 2. Owner memakai sesi RLS user untuk mencatat ai_usage dan usulan receipt_scans
select tests.login(:'rina');
select lives_ok(
  format($$insert into public.ai_usage (wedding_id, month_wib, feature, tokens_used) values (%L, '2026-12', 'receipt_scan', 600)$$, :'wedding'),
  'owner mencatat pemakaian token AI dalam batas kuota bulanan'
);
select throws_ok(
  format($$insert into public.ai_usage (wedding_id, month_wib, feature, tokens_used) values (%L, '2026-12', 'receipt_scan', 500)$$, :'wedding'),
  'P0001', 'ai_quota_exceeded',
  'pemakaian token melewati batas ai.monthly_tokens ditolak di level DB'
);

-- 3. Klien tidak bisa menghapus atau mengubah ai_usage untuk mereset kuota
select throws_ok(
  $$delete from public.ai_usage$$,
  '42501', null, 'klien tidak boleh menghapus baris ai_usage'
);
select throws_ok(
  $$update public.ai_usage set tokens_used = 0$$,
  '42501', null, 'klien tidak boleh mengubah tokens_used di ai_usage'
);

-- 4. Usulan receipt_scans tersimpan tanpa membuat payments otomatis
select lives_ok(
  format($$insert into public.receipt_scans (wedding_id, status, provider, extracted_json, input_tokens, output_tokens)
    values (%L, 'extracted', 'fake', '{"label":"DP Katering","amount":5000000}'::jsonb, 400, 200)$$, :'wedding'),
  'owner menyimpan usulan hasil pindai struk'
);
select is(
  (select count(*) from public.payments where wedding_id = :'wedding')::int,
  0,
  'menyimpan receipt_scans tidak otomatis membuat baris payments (D-021)'
);

-- 5. Viewer dapat melihat receipt_scans tetapi ditolak membuat scan baru
select tests.login(:'viewer');
select is((select count(*) from public.receipt_scans where wedding_id = :'wedding')::int, 1, 'budget viewer melihat riwayat scan');
select throws_ok(
  format($$insert into public.receipt_scans (wedding_id, status, provider) values (%L, 'extracted', 'fake')$$, :'wedding'),
  '42501', null, 'budget viewer ditolak membuat receipt_scan'
);

-- 6. Tenant lain terisolasi penuh
select tests.login(:'luar');
select is((select count(*) from public.receipt_scans where wedding_id = :'wedding')::int, 0, 'tenant lain tidak melihat receipt_scans');

select tests.logout();
select * from finish();
rollback;
