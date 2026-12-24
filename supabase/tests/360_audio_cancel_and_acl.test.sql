begin;
select plan(11);

select tests.create_user('rina@example.com') as rina \gset
select tests.create_user('budi@example.com') as budi \gset
select tests.create_wedding(:'rina') as wedding \gset

-- 1. Bucket invitation-media menerima audio MP3/M4A/OGG (maks 5 MB).
select ok(
  (select array['audio/mpeg', 'audio/mp4', 'audio/ogg'] <@ allowed_mime_types
   from storage.buckets where id = 'invitation-media'),
  'bucket invitation-media mengizinkan MIME audio/mpeg, audio/mp4, audio/ogg'
);

-- 2. Fungsi trigger di schema private tidak dapat dieksekusi langsung oleh authenticated/anon.
select ok(
  not has_function_privilege('authenticated', 'private.invitations_premium_guard()', 'EXECUTE'),
  'authenticated tidak punya EXECUTE pada private.invitations_premium_guard()'
);
select ok(
  not has_function_privilege('authenticated', 'private.seserahan_limits_guard()', 'EXECUTE'),
  'authenticated tidak punya EXECUTE pada private.seserahan_limits_guard()'
);
select ok(
  not has_function_privilege('authenticated', 'private.seserahan_budget_link_guard()', 'EXECUTE'),
  'authenticated tidak punya EXECUTE pada private.seserahan_budget_link_guard()'
);
select ok(
  not has_function_privilege('authenticated', 'private.album_photos_update_guard()', 'EXECUTE'),
  'authenticated tidak punya EXECUTE pada private.album_photos_update_guard()'
);
select ok(
  not has_function_privilege('anon', 'public.rpc_cancel_pending_order(uuid, uuid)', 'EXECUTE'),
  'anon tidak punya EXECUTE pada rpc_cancel_pending_order'
);

-- 3. Siapkan tagihan pending & paid milik wedding Rina.
update public.weddings
set plan = 'free', limits = (select limits from public.plans where key = 'free')
where id = :'wedding';
update public.plans set price_idr = 149000 where key = 'paid';

select tests.login(:'rina');
select (public.rpc_create_order(:'wedding', 'plan', 'paid', 1, 'fake')->>'id') as pending_order_id \gset
select (public.rpc_create_order(:'wedding', 'plan', 'paid', 1, 'fake')->>'id') as paid_order_id \gset
select tests.logout();

update public.orders set status = 'paid' where id = :'paid_order_id';

-- Bukan owner ditolak.
select tests.login(:'budi');
select throws_ok(
  format($$select public.rpc_cancel_pending_order(%L, %L)$$, :'wedding', :'pending_order_id'),
  '42501', 'owner_only', 'bukan owner ditolak membatalkan tagihan'
);
select tests.logout();

-- Owner dapat membatalkan tagihan pending.
select tests.login(:'rina');
select is(
  public.rpc_cancel_pending_order(:'wedding', :'pending_order_id'),
  'cancelled',
  'owner berhasil membatalkan tagihan pending'
);
select is(
  (select status from public.orders where id = :'pending_order_id'),
  'cancelled',
  'status tagihan berubah menjadi cancelled'
);
-- Membatalkan ulang atau membatalkan tagihan paid ditolak.
select throws_ok(
  format($$select public.rpc_cancel_pending_order(%L, %L)$$, :'wedding', :'pending_order_id'),
  '22023', 'order_not_pending', 'tagihan yang sudah dibatalkan tidak dapat dibatalkan ulang'
);
select throws_ok(
  format($$select public.rpc_cancel_pending_order(%L, %L)$$, :'wedding', :'paid_order_id'),
  '22023', 'order_not_pending', 'tagihan yang sudah lunas tidak dapat dibatalkan'
);
select tests.logout();

select * from finish();
rollback;
