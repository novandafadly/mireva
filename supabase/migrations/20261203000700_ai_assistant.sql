-- Phase 3.4 (M-22, P3-3.4): asisten AI kontekstual (F-21).
-- AI membaca data lewat sesi RLS pengguna dan hanya MENGUSULKAN perubahan. Usulan
-- (`ai_actions`) berstatus pending dan baru mengubah data setelah pengguna menyetujui
-- diff-nya lewat `rpc_decide_ai_action`, di bawah sesi pengguna (D-021).
-- Pemetaan DG-15: modul `asisten` memakai izin `planning` (lihat untuk membaca, edit untuk menerapkan).

create table public.ai_threads (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default '' check (length(title) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, wedding_id)
);
create index ai_threads_user_idx on public.ai_threads (wedding_id, user_id, updated_at desc);
create trigger ai_threads_set_updated_at before update on public.ai_threads
  for each row execute function private.set_updated_at();

create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null,
  thread_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (length(content) between 1 and 6000),
  created_at timestamptz not null default now(),
  constraint ai_messages_thread_fkey foreign key (thread_id, wedding_id)
    references public.ai_threads (id, wedding_id) on delete cascade
);
create index ai_messages_thread_idx on public.ai_messages (thread_id, created_at);

create table public.ai_actions (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null,
  thread_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('add_checklist_item')),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  -- Diff yang ditampilkan ke pengguna: kondisi sebelum (null bila item baru) dan sesudah.
  before_state jsonb,
  after_state jsonb not null check (jsonb_typeof(after_state) = 'object'),
  status text not null default 'pending' check (status in ('pending', 'applied', 'rejected', 'expired')),
  expires_at timestamptz not null default now() + interval '24 hours',
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  constraint ai_actions_thread_fkey foreign key (thread_id, wedding_id)
    references public.ai_threads (id, wedding_id) on delete cascade
);
create index ai_actions_thread_idx on public.ai_actions (thread_id, created_at);

alter table public.ai_threads enable row level security;
alter table public.ai_messages enable row level security;
alter table public.ai_actions enable row level security;
revoke all on public.ai_threads, public.ai_messages, public.ai_actions from public, anon, authenticated;
grant select, insert, delete on public.ai_threads to authenticated;
grant select, insert on public.ai_messages, public.ai_actions to authenticated;

-- Percakapan bersifat pribadi: hanya pembuatnya, dan hanya selama masih punya izin planning:view.
create policy ai_threads_select on public.ai_threads for select to authenticated
  using (user_id = (select auth.uid()) and private.has_access(wedding_id, 'planning', 'view'));
create policy ai_threads_insert on public.ai_threads for insert to authenticated
  with check (user_id = (select auth.uid()) and private.has_access(wedding_id, 'planning', 'view'));
create policy ai_threads_delete on public.ai_threads for delete to authenticated
  using (user_id = (select auth.uid()));

create policy ai_messages_select on public.ai_messages for select to authenticated
  using (user_id = (select auth.uid()) and private.has_access(wedding_id, 'planning', 'view'));
create policy ai_messages_insert on public.ai_messages for insert to authenticated
  with check (user_id = (select auth.uid()) and private.has_access(wedding_id, 'planning', 'view'));

create policy ai_actions_select on public.ai_actions for select to authenticated
  using (user_id = (select auth.uid()) and private.has_access(wedding_id, 'planning', 'view'));
create policy ai_actions_insert on public.ai_actions for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'pending'
    and private.has_access(wedding_id, 'planning', 'view')
  );

-- Pemakaian token fitur asisten dicatat oleh pengguna dengan izin planning:view,
-- tanpa membuka tulis anggaran. Kuota bulanan tetap ditegakkan trigger ai_usage_check_quota.
drop policy ai_usage_insert on public.ai_usage;
create policy ai_usage_insert on public.ai_usage for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      (feature = 'receipt_scan' and private.has_access(wedding_id, 'budget', 'edit'))
      or (feature = 'assistant' and private.has_access(wedding_id, 'planning', 'view'))
    )
  );
drop policy ai_usage_select on public.ai_usage;
create policy ai_usage_select on public.ai_usage for select to authenticated
  using (
    private.has_access(wedding_id, 'budget', 'view')
    or (feature = 'assistant' and private.has_access(wedding_id, 'planning', 'view'))
  );

-- ---------------------------------------------------------------------------
-- Keputusan pengguna atas usulan. Satu-satunya jalur yang mengubah data usulan AI.
-- ---------------------------------------------------------------------------
create function private.decide_ai_action(p_action_id uuid, p_approve boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action public.ai_actions%rowtype;
  v_title text;
  v_stage text;
  v_due date;
begin
  if auth.uid() is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into v_action from public.ai_actions where id = p_action_id for update;
  if not found or v_action.user_id <> auth.uid() then
    raise exception 'ai_action_not_found' using errcode = 'P0002';
  end if;
  if v_action.status <> 'pending' then
    raise exception 'ai_action_not_pending' using errcode = '22023';
  end if;

  -- Usulan basi tidak pernah diterapkan.
  if v_action.expires_at <= now() then
    update public.ai_actions set status = 'expired', decided_at = now() where id = v_action.id;
    return jsonb_build_object('status', 'expired');
  end if;

  if not p_approve then
    update public.ai_actions set status = 'rejected', decided_at = now() where id = v_action.id;
    return jsonb_build_object('status', 'rejected');
  end if;

  if not private.has_access(v_action.wedding_id, 'planning', 'edit') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if v_action.kind = 'add_checklist_item' then
    v_title := btrim(coalesce(v_action.payload ->> 'title', ''));
    v_stage := v_action.payload ->> 'stage';
    if length(v_title) not between 1 and 200
       or v_stage not in ('m12', 'm9', 'm6', 'm3', 'm1', 'd7', 'd1', 'd0') then
      raise exception 'invalid_ai_payload' using errcode = '22023';
    end if;
    if coalesce(v_action.payload ->> 'dueDate', '') <> '' then
      if (v_action.payload ->> 'dueDate') !~ '^\d{4}-\d{2}-\d{2}$' then
        raise exception 'invalid_ai_payload' using errcode = '22023';
      end if;
      v_due := (v_action.payload ->> 'dueDate')::date;
    end if;
    insert into public.checklist_items (wedding_id, stage, title, due_date, source, needs_review)
    values (v_action.wedding_id, v_stage, v_title, v_due, 'ai', true);
  end if;

  update public.ai_actions set status = 'applied', decided_at = now() where id = v_action.id;
  return jsonb_build_object('status', 'applied');
end;
$$;

create function public.rpc_decide_ai_action(p_action_id uuid, p_approve boolean)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select private.decide_ai_action(p_action_id, p_approve);
$$;

revoke all on function
  private.decide_ai_action(uuid, boolean),
  public.rpc_decide_ai_action(uuid, boolean)
from public, anon, authenticated;
grant execute on function
  private.decide_ai_action(uuid, boolean),
  public.rpc_decide_ai_action(uuid, boolean)
to authenticated;
