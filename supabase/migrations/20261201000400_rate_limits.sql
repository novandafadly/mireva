-- Modul 1.7 / Fondasi Keamanan (M-10): rate limiting berbasis PostgreSQL (D-016).
-- Skema `private` tidak diekspos ke PostgREST; wrapper tipis di `public`
-- hanya diberikan hak EXECUTE kepada `service_role`.
-- Lihat docs/plan/02-architecture-and-security.md §3 & §4.

create table private.rate_limits (
  key text not null check (length(btrim(key)) between 1 and 200),
  window_start timestamptz not null,
  count integer not null default 1 check (count >= 1),
  primary key (key, window_start)
);

create index rate_limits_window_idx on private.rate_limits (window_start);

create function private.hit_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns table (
  allowed boolean,
  current_count integer,
  reset_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window_start timestamptz;
  v_count integer;
begin
  if p_limit < 1 or p_window_seconds < 1 then
    raise exception 'invalid_rate_limit_args' using errcode = '22023';
  end if;

  v_window_start := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds
  );

  insert into private.rate_limits (key, window_start, count)
  values (p_key, v_window_start, 1)
  on conflict (key, window_start)
  do update set count = private.rate_limits.count + 1
  returning private.rate_limits.count into v_count;

  return query
  select
    (v_count <= p_limit),
    v_count,
    v_window_start + make_interval(secs => p_window_seconds);
end;
$$;

create function private.prune_rate_limits(p_older_than_seconds integer default 86400)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted integer;
begin
  delete from private.rate_limits
  where window_start < now() - make_interval(secs => greatest(p_older_than_seconds, 60));
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

-- Wrapper tipis di public: HANYA untuk service_role (D-026, Vol. 02 §3 #7).
create function public.rpc_hit_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns table (
  allowed boolean,
  current_count integer,
  reset_at timestamptz
)
language sql
security definer
set search_path = ''
as $$
  select * from private.hit_rate_limit(p_key, p_limit, p_window_seconds);
$$;

create function public.rpc_prune_rate_limits(p_older_than_seconds integer default 86400)
returns integer
language sql
security definer
set search_path = ''
as $$
  select private.prune_rate_limits(p_older_than_seconds);
$$;

revoke all on table private.rate_limits from public, anon, authenticated;
revoke all on function
  private.hit_rate_limit(text, integer, integer),
  private.prune_rate_limits(integer),
  public.rpc_hit_rate_limit(text, integer, integer),
  public.rpc_prune_rate_limits(integer)
from public, anon, authenticated;

grant execute on function
  private.hit_rate_limit(text, integer, integer),
  private.prune_rate_limits(integer),
  public.rpc_hit_rate_limit(text, integer, integer),
  public.rpc_prune_rate_limits(integer)
to service_role;
