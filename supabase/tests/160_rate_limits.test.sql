begin;
select plan(10);

select tests.create_user('rina@example.com') as rina \gset

-- 1. Wrapper public.rpc_hit_rate_limit dan rpc_prune_rate_limits menolak anon & authenticated
select tests.login_anon();
select throws_ok(
  $$select * from public.rpc_hit_rate_limit('test:anon', 5, 60)$$,
  '42501', null, 'anon ditolak memanggil rpc_hit_rate_limit'
);
select throws_ok(
  $$select public.rpc_prune_rate_limits(60)$$,
  '42501', null, 'anon ditolak memanggil rpc_prune_rate_limits'
);

select tests.login(:'rina');
select throws_ok(
  $$select * from public.rpc_hit_rate_limit('test:auth', 5, 60)$$,
  '42501', null, 'authenticated ditolak memanggil rpc_hit_rate_limit'
);
select throws_ok(
  $$select public.rpc_prune_rate_limits(60)$$,
  '42501', null, 'authenticated ditolak memanggil rpc_prune_rate_limits'
);

-- 2. service_role dapat memanggil wrapper dan limit bekerja akurat
select tests.logout();
set local role service_role;

select results_eq(
  $$select allowed, current_count from public.rpc_hit_rate_limit('rsvp:ip:1.2.3.4', 2, 60)$$,
  $$values (true, 1)$$,
  'hit ke-1 dalam batas diizinkan'
);
select results_eq(
  $$select allowed, current_count from public.rpc_hit_rate_limit('rsvp:ip:1.2.3.4', 2, 60)$$,
  $$values (true, 2)$$,
  'hit ke-2 pas batas masih diizinkan'
);
select results_eq(
  $$select allowed, current_count from public.rpc_hit_rate_limit('rsvp:ip:1.2.3.4', 2, 60)$$,
  $$values (false, 3)$$,
  'hit ke-3 melewati batas ditolak'
);
select results_eq(
  $$select allowed, current_count from public.rpc_hit_rate_limit('rsvp:ip:5.6.7.8', 2, 60)$$,
  $$values (true, 1)$$,
  'kunci berbeda punya counter terpisah'
);

-- 3. Pruning membersihkan entri kedaluwarsa tanpa menghapus entri aktif
reset role;
insert into private.rate_limits (key, window_start, count)
values ('stale:key', now() - interval '2 days', 9);

set local role service_role;
select ok(
  (select public.rpc_prune_rate_limits(3600) >= 1),
  'rpc_prune_rate_limits menghapus entri lama'
);
reset role;
select is(
  (select count(*) from private.rate_limits where key = 'stale:key')::int,
  0,
  'entri stale sudah bersih dari private.rate_limits'
);

select * from finish();
rollback;
