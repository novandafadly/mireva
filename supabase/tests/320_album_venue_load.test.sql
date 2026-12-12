begin;
select plan(4);

-- Venue network: 100 guests upload through one shared IP within a minute.
-- Mirrors RATE_LIMIT_POLICIES.publicAlbumIp (120/60s) and publicAlbumSlug (600/60s).
set local role service_role;

select is(
  (select count(*) filter (where allowed) from (
    select (public.rpc_hit_rate_limit('album:ip:203.0.113.7', 120, 60)).allowed
    from generate_series(1, 100)
  ) hits),
  100::bigint,
  '100 unggahan dari satu IP venue tidak diblokir'
);

select is(
  (select count(*) filter (where not allowed) from (
    select (public.rpc_hit_rate_limit('album:ip:203.0.113.7', 120, 60)).allowed
    from generate_series(1, 25)
  ) hits),
  5::bigint,
  'lewat 120 per menit, sisanya ditolak (hit ke-121 sampai ke-125)'
);

select is(
  (select count(*) filter (where allowed) from (
    select (public.rpc_hit_rate_limit('album:slug:rina-dimas', 600, 60)).allowed
    from generate_series(1, 400)
  ) hits),
  400::bigint,
  '400 unggahan untuk satu undangan dari banyak IP tidak diblokir oleh batas slug'
);

select is(
  (select allowed from public.rpc_hit_rate_limit('album:ip:198.51.100.9', 120, 60)),
  true,
  'IP lain tidak terpengaruh penuhnya IP venue'
);

select * from finish();
rollback;
