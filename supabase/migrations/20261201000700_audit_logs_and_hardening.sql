-- Modul 1.9 (M-13): audit_logs append-only dan helper GC objek Storage yatim.
-- Lihat docs/plan/03-phase-1-mvp-completion.md §7 dan docs/plan/02-architecture-and-security.md §6-7.

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid references public.weddings (id) on delete set null,
  actor_type text not null check (actor_type in ('user', 'crew', 'guest', 'system', 'admin')),
  actor_id text check (actor_id is null or length(actor_id) <= 120),
  action text not null check (length(btrim(action)) between 1 and 100),
  entity_type text not null default '' check (length(entity_type) <= 80),
  entity_id text check (entity_id is null or length(entity_id) <= 120),
  meta jsonb not null default '{}'::jsonb check (jsonb_typeof(meta) = 'object'),
  created_at timestamptz not null default now()
);

create index audit_logs_wedding_idx on public.audit_logs (wedding_id, created_at desc);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

create function private.audit_logs_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_logs_append_only' using errcode = '42501';
end;
$$;

create trigger audit_logs_immutable
  before update or delete on public.audit_logs
  for each row execute function private.audit_logs_immutable();

create function private.write_audit_log(
  p_wedding_id uuid,
  p_actor_type text,
  p_actor_id text,
  p_action text,
  p_entity_type text default '',
  p_entity_id text default null,
  p_meta jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.audit_logs (
    wedding_id,
    actor_type,
    actor_id,
    action,
    entity_type,
    entity_id,
    meta
  )
  values (
    p_wedding_id,
    p_actor_type,
    p_actor_id,
    p_action,
    coalesce(p_entity_type, ''),
    p_entity_id,
    coalesce(p_meta, '{}'::jsonb)
  )
  returning id into v_id;

  return v_id;
end;
$$;

create function public.rpc_write_audit_log(
  p_wedding_id uuid,
  p_actor_type text,
  p_actor_id text,
  p_action text,
  p_entity_type text default '',
  p_entity_id text default null,
  p_meta jsonb default '{}'::jsonb
)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select private.write_audit_log(
    p_wedding_id,
    p_actor_type,
    p_actor_id,
    p_action,
    p_entity_type,
    p_entity_id,
    p_meta
  );
$$;

-- Helper GC objek yatim di bucket `wedding-files` yang tidak memiliki baris metadata `attachments`.
create function private.list_orphan_wedding_files(
  p_older_than_minutes integer default 60,
  p_limit integer default 200
)
returns table (
  bucket_id text,
  path text
)
language sql
security definer
set search_path = ''
as $$
  select o.bucket_id, o.name as path
  from storage.objects o
  where o.bucket_id = 'wedding-files'
    and o.created_at < now() - make_interval(mins => greatest(p_older_than_minutes, 1))
    and not exists (
      select 1
      from public.attachments a
      where a.bucket = o.bucket_id
        and a.path = o.name
    )
  order by o.created_at asc
  limit least(greatest(p_limit, 1), 1000);
$$;

create function public.rpc_list_orphan_wedding_files(
  p_older_than_minutes integer default 60,
  p_limit integer default 200
)
returns table (
  bucket_id text,
  path text
)
language sql
security definer
set search_path = ''
as $$
  select * from private.list_orphan_wedding_files(p_older_than_minutes, p_limit);
$$;

alter table public.audit_logs enable row level security;

revoke all on public.audit_logs from public, anon, authenticated;
grant select on public.audit_logs to authenticated;

create policy audit_logs_select on public.audit_logs
  for select to authenticated
  using (wedding_id is not null and private.is_owner(wedding_id));

revoke all on function
  private.audit_logs_immutable(),
  private.write_audit_log(uuid, text, text, text, text, text, jsonb),
  public.rpc_write_audit_log(uuid, text, text, text, text, text, jsonb),
  private.list_orphan_wedding_files(integer, integer),
  public.rpc_list_orphan_wedding_files(integer, integer)
from public, anon, authenticated;

grant execute on function
  private.write_audit_log(uuid, text, text, text, text, text, jsonb),
  public.rpc_write_audit_log(uuid, text, text, text, text, text, jsonb),
  private.list_orphan_wedding_files(integer, integer),
  public.rpc_list_orphan_wedding_files(integer, integer)
to service_role;
