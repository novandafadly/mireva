-- Phase 2.4 (M-17): AI Pemindai Struk (F-16) — receipt_scans & ai_usage.
-- Memakai sesi RLS user (bukan service_role), kuota bulanan kalender WIB (DG-14),
-- dan AI hanya menyimpan usulan hingga dikonfirmasi eksplisit oleh user (D-021).

create table public.receipt_scans (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  uploaded_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  status text not null default 'extracted' check (
    status in ('pending', 'extracted', 'confirmed', 'discarded', 'failed')
  ),
  provider text not null default 'fake' check (length(btrim(provider)) between 1 and 40),
  extracted_json jsonb not null default '{}'::jsonb check (jsonb_typeof(extracted_json) = 'object'),
  confirmed_payment_id uuid references public.payments (id) on delete set null,
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index receipt_scans_wedding_idx on public.receipt_scans (wedding_id, created_at desc);

create trigger receipt_scans_set_updated_at
  before update on public.receipt_scans
  for each row execute function private.set_updated_at();

create table public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  month_wib text not null check (month_wib ~ '^\d{4}-\d{2}$'),
  feature text not null check (feature in ('receipt_scan', 'assistant')),
  tokens_used integer not null check (tokens_used >= 0 and tokens_used <= 1000000),
  created_at timestamptz not null default now()
);

create index ai_usage_wedding_month_idx on public.ai_usage (wedding_id, month_wib);

-- Guard kuota bulanan `ai.monthly_tokens` pada level database (DG-14).
create function private.ai_usage_check_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit integer;
  v_used bigint;
begin
  -- Kunci baris wedding agar dua permintaan paralel tidak melampaui kuota.
  perform 1 from public.weddings where id = new.wedding_id for update;

  v_limit := private.wedding_limit(new.wedding_id, 'ai.monthly_tokens');
  select coalesce(sum(tokens_used), 0)::bigint into v_used
  from public.ai_usage
  where wedding_id = new.wedding_id
    and month_wib = new.month_wib;

  if v_used + new.tokens_used > v_limit then
    raise exception 'ai_quota_exceeded' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

create trigger ai_usage_check_quota
  before insert on public.ai_usage
  for each row execute function private.ai_usage_check_quota();

-- RLS & Grants (D-026): ai_usage hanya select & insert (append-only untuk klien).
alter table public.receipt_scans enable row level security;
alter table public.ai_usage enable row level security;

revoke all on public.receipt_scans, public.ai_usage from public, anon, authenticated;
grant select, insert, update on public.receipt_scans to authenticated;
grant select, insert on public.ai_usage to authenticated;

create policy receipt_scans_select on public.receipt_scans
  for select to authenticated
  using (private.has_access(wedding_id, 'budget', 'view'));

create policy receipt_scans_insert on public.receipt_scans
  for insert to authenticated
  with check (
    private.has_access(wedding_id, 'budget', 'edit')
    and uploaded_by = (select auth.uid())
  );

create policy receipt_scans_update on public.receipt_scans
  for update to authenticated
  using (private.has_access(wedding_id, 'budget', 'edit'))
  with check (private.has_access(wedding_id, 'budget', 'edit'));

create policy ai_usage_select on public.ai_usage
  for select to authenticated
  using (private.has_access(wedding_id, 'budget', 'view'));

create policy ai_usage_insert on public.ai_usage
  for insert to authenticated
  with check (
    private.has_access(wedding_id, 'budget', 'edit')
    and user_id = (select auth.uid())
  );

revoke all on function private.ai_usage_check_quota() from public, anon, authenticated;
