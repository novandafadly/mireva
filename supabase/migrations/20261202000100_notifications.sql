-- Phase 2.5 (M-18): tabel notifications idempoten (dedupe_key) untuk pengingat harian.
-- Lihat docs/plan/04-phase-2-differentiators.md §6 dan docs/plan/02-architecture-and-security.md §3.

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  dedupe_key text not null unique check (length(btrim(dedupe_key)) between 1 and 200),
  channel text not null check (channel in ('email', 'in_app')),
  kind text not null check (kind in ('payment_due', 'checklist_due', 'assignment_digest', 'system')),
  title text not null check (length(btrim(title)) between 1 and 200),
  body text not null default '' check (length(body) <= 2000),
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  sent_at timestamptz,
  read_at timestamptz,
  error_message text check (error_message is null or length(error_message) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index notifications_wedding_idx on public.notifications (wedding_id, created_at desc);
create index notifications_user_unread_idx
  on public.notifications (user_id, created_at desc)
  where read_at is null;

create trigger notifications_set_updated_at
  before update on public.notifications
  for each row execute function private.set_updated_at();

create function private.enqueue_notification(
  p_wedding_id uuid,
  p_user_id uuid,
  p_dedupe_key text,
  p_channel text,
  p_kind text,
  p_title text,
  p_body text default ''
)
returns table (
  id uuid,
  inserted boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.notifications (
    wedding_id,
    user_id,
    dedupe_key,
    channel,
    kind,
    title,
    body
  )
  values (
    p_wedding_id,
    p_user_id,
    btrim(p_dedupe_key),
    p_channel,
    p_kind,
    btrim(p_title),
    coalesce(p_body, '')
  )
  on conflict (dedupe_key) do nothing
  returning public.notifications.id into v_id;

  if v_id is not null then
    return query select v_id, true;
    return;
  end if;

  select n.id into v_id
  from public.notifications n
  where n.dedupe_key = btrim(p_dedupe_key);

  return query select v_id, false;
end;
$$;

create function private.mark_notification_delivery(
  p_id uuid,
  p_status text,
  p_error_message text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_status not in ('sent', 'failed') then
    raise exception 'invalid_notification_status' using errcode = '22023';
  end if;

  update public.notifications
  set
    status = p_status,
    sent_at = case when p_status = 'sent' then now() else sent_at end,
    error_message = case when p_status = 'failed' then left(coalesce(p_error_message, ''), 500) else null end
  where id = p_id;
end;
$$;

-- Wrapper tipis di public: HANYA untuk service_role (D-026, Vol. 02 §3 #7).
create function public.rpc_enqueue_notification(
  p_wedding_id uuid,
  p_user_id uuid,
  p_dedupe_key text,
  p_channel text,
  p_kind text,
  p_title text,
  p_body text default ''
)
returns table (
  id uuid,
  inserted boolean
)
language sql
security definer
set search_path = ''
as $$
  select * from private.enqueue_notification(
    p_wedding_id,
    p_user_id,
    p_dedupe_key,
    p_channel,
    p_kind,
    p_title,
    p_body
  );
$$;

create function public.rpc_mark_notification_delivery(
  p_id uuid,
  p_status text,
  p_error_message text default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  select private.mark_notification_delivery(p_id, p_status, p_error_message);
$$;

alter table public.notifications enable row level security;

revoke all on public.notifications from public, anon, authenticated;
grant select, update (read_at) on public.notifications to authenticated;

create policy notifications_select on public.notifications
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_owner(wedding_id));

create policy notifications_update_read on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on function
  private.enqueue_notification(uuid, uuid, text, text, text, text, text),
  private.mark_notification_delivery(uuid, text, text),
  public.rpc_enqueue_notification(uuid, uuid, text, text, text, text, text),
  public.rpc_mark_notification_delivery(uuid, text, text)
from public, anon, authenticated;

grant execute on function
  private.enqueue_notification(uuid, uuid, text, text, text, text, text),
  private.mark_notification_delivery(uuid, text, text),
  public.rpc_enqueue_notification(uuid, uuid, text, text, text, text, text),
  public.rpc_mark_notification_delivery(uuid, text, text)
to service_role;
