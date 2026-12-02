-- Phase 2.3 (M-16): Keuangan Lanjutan (F-15) — parties, budget_item_shares (10.000 bp),
-- paid_by_party_id, contributions, guest_simulations, savings_goals, savings_deposits.
-- Dikunci entitlement `finance.advanced` + izin modul `budget`.

create function private.wedding_can(p_wedding_id uuid, p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select (w.limits ->> p_key) = 'true' from public.weddings w where w.id = p_wedding_id),
    false
  );
$$;

revoke all on function private.wedding_can(uuid, text) from public, anon;
grant execute on function private.wedding_can(uuid, text) to authenticated, service_role;

-- 1. Pihak kontributor / patungan
create table public.parties (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 100),
  role text not null default 'couple' check (
    role in ('bride_family', 'groom_family', 'couple', 'sponsor', 'other')
  ),
  notes text not null default '' check (length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, wedding_id)
);

create index parties_wedding_idx on public.parties (wedding_id, created_at);

create trigger parties_set_updated_at
  before update on public.parties
  for each row execute function private.set_updated_at();

-- 2. Pembagian biaya per item dalam basis poin (total wajib = 10.000 bp per item)
create table public.budget_item_shares (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  budget_item_id uuid not null,
  party_id uuid not null,
  share_bps integer not null check (share_bps between 1 and 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (budget_item_id, party_id),
  constraint budget_item_shares_item_fkey
    foreign key (budget_item_id, wedding_id)
    references public.budget_items (id, wedding_id)
    on delete cascade,
  constraint budget_item_shares_party_fkey
    foreign key (party_id, wedding_id)
    references public.parties (id, wedding_id)
    on delete cascade
);

create index budget_item_shares_wedding_idx on public.budget_item_shares (wedding_id, budget_item_id);

create trigger budget_item_shares_set_updated_at
  before update on public.budget_item_shares
  for each row execute function private.set_updated_at();

create function private.check_budget_item_shares_total()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_item_id uuid;
  v_count integer;
  v_sum integer;
begin
  v_item_id := coalesce(new.budget_item_id, old.budget_item_id);
  select count(*)::int, coalesce(sum(share_bps), 0)::int
  into v_count, v_sum
  from public.budget_item_shares
  where budget_item_id = v_item_id;

  if v_count > 0 and v_sum <> 10000 then
    raise exception 'shares_must_equal_10000_bps' using errcode = '23514';
  end if;
  return null;
end;
$$;

create constraint trigger budget_item_shares_total_10000
  after insert or update or delete on public.budget_item_shares
  deferrable initially deferred
  for each row execute function private.check_budget_item_shares_total();

-- RPC atomik untuk menyetel pembagian basis poin satu item anggaran.
create function private.set_budget_item_shares(
  p_wedding_id uuid,
  p_budget_item_id uuid,
  p_shares jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_entry jsonb;
  v_party_id uuid;
  v_bps integer;
  v_total integer := 0;
begin
  if not private.has_access(p_wedding_id, 'budget', 'edit')
     or not private.wedding_can(p_wedding_id, 'finance.advanced') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_shares is null or jsonb_typeof(p_shares) <> 'array' then
    raise exception 'invalid_shares' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.budget_items where id = p_budget_item_id and wedding_id = p_wedding_id
  ) then
    raise exception 'budget_item_not_found' using errcode = 'P0001';
  end if;

  if jsonb_array_length(p_shares) = 0 then
    delete from public.budget_item_shares
    where wedding_id = p_wedding_id and budget_item_id = p_budget_item_id;
    return;
  end if;

  for v_entry in select * from jsonb_array_elements(p_shares)
  loop
    v_bps := (v_entry ->> 'share_bps')::integer;
    if v_bps is null or v_bps < 1 or v_bps > 10000 then
      raise exception 'invalid_share_bps' using errcode = '23514';
    end if;
    v_total := v_total + v_bps;
  end loop;

  if v_total <> 10000 then
    raise exception 'shares_must_equal_10000_bps' using errcode = '23514';
  end if;

  delete from public.budget_item_shares
  where wedding_id = p_wedding_id and budget_item_id = p_budget_item_id;

  for v_entry in select * from jsonb_array_elements(p_shares)
  loop
    v_party_id := (v_entry ->> 'party_id')::uuid;
    v_bps := (v_entry ->> 'share_bps')::integer;
    insert into public.budget_item_shares (wedding_id, budget_item_id, party_id, share_bps)
    values (p_wedding_id, p_budget_item_id, v_party_id, v_bps);
  end loop;
end;
$$;

create function public.rpc_set_budget_item_shares(
  p_wedding_id uuid,
  p_budget_item_id uuid,
  p_shares jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  select private.set_budget_item_shares(p_wedding_id, p_budget_item_id, p_shares);
$$;

-- 3. Kolom paid_by_party_id pada payments
alter table public.payments
  add column if not exists paid_by_party_id uuid;

alter table public.payments
  add constraint payments_party_fkey
  foreign key (paid_by_party_id, wedding_id)
  references public.parties (id, wedding_id)
  on delete set null (paid_by_party_id);

-- 4. Kontribusi dana dari pihak
create table public.contributions (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  party_id uuid not null,
  amount bigint not null check (amount between 1 and 1000000000000),
  contributed_at date not null default current_date,
  notes text not null default '' check (length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contributions_party_fkey
    foreign key (party_id, wedding_id)
    references public.parties (id, wedding_id)
    on delete cascade
);

create index contributions_wedding_idx on public.contributions (wedding_id, contributed_at desc);

create trigger contributions_set_updated_at
  before update on public.contributions
  for each row execute function private.set_updated_at();

-- 5. Simulasi jumlah tamu (what-if terhadap biaya per pax)
create table public.guest_simulations (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  label text not null check (length(btrim(label)) between 1 and 100),
  simulated_pax integer not null check (simulated_pax between 0 and 100000),
  notes text not null default '' check (length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index guest_simulations_wedding_idx on public.guest_simulations (wedding_id, created_at);

create trigger guest_simulations_set_updated_at
  before update on public.guest_simulations
  for each row execute function private.set_updated_at();

-- 6. Target tabungan & setoran
create table public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 120),
  target_amount bigint not null check (target_amount between 1 and 1000000000000),
  target_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, wedding_id)
);

create index savings_goals_wedding_idx on public.savings_goals (wedding_id, created_at);

create trigger savings_goals_set_updated_at
  before update on public.savings_goals
  for each row execute function private.set_updated_at();

create table public.savings_deposits (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  goal_id uuid not null,
  party_id uuid,
  amount bigint not null check (amount between 1 and 1000000000000),
  deposited_at date not null default current_date,
  notes text not null default '' check (length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint savings_deposits_goal_fkey
    foreign key (goal_id, wedding_id)
    references public.savings_goals (id, wedding_id)
    on delete cascade,
  constraint savings_deposits_party_fkey
    foreign key (party_id, wedding_id)
    references public.parties (id, wedding_id)
    on delete set null (party_id)
);

create index savings_deposits_goal_idx on public.savings_deposits (wedding_id, goal_id, deposited_at desc);

create trigger savings_deposits_set_updated_at
  before update on public.savings_deposits
  for each row execute function private.set_updated_at();

-- RLS & Grants (D-026)
alter table public.parties enable row level security;
alter table public.budget_item_shares enable row level security;
alter table public.contributions enable row level security;
alter table public.guest_simulations enable row level security;
alter table public.savings_goals enable row level security;
alter table public.savings_deposits enable row level security;

revoke all on
  public.parties,
  public.budget_item_shares,
  public.contributions,
  public.guest_simulations,
  public.savings_goals,
  public.savings_deposits
from public, anon, authenticated;

grant select, insert, update, delete on
  public.parties,
  public.budget_item_shares,
  public.contributions,
  public.guest_simulations,
  public.savings_goals,
  public.savings_deposits
to authenticated;

-- Kebijakan seragam: izin `budget` + entitlement `finance.advanced`
create policy parties_select on public.parties for select to authenticated
  using (private.has_access(wedding_id, 'budget', 'view') and private.wedding_can(wedding_id, 'finance.advanced'));
create policy parties_insert on public.parties for insert to authenticated
  with check (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'));
create policy parties_update on public.parties for update to authenticated
  using (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'))
  with check (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'));
create policy parties_delete on public.parties for delete to authenticated
  using (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'));

create policy budget_item_shares_select on public.budget_item_shares for select to authenticated
  using (private.has_access(wedding_id, 'budget', 'view') and private.wedding_can(wedding_id, 'finance.advanced'));
create policy budget_item_shares_insert on public.budget_item_shares for insert to authenticated
  with check (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'));
create policy budget_item_shares_update on public.budget_item_shares for update to authenticated
  using (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'))
  with check (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'));
create policy budget_item_shares_delete on public.budget_item_shares for delete to authenticated
  using (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'));

create policy contributions_select on public.contributions for select to authenticated
  using (private.has_access(wedding_id, 'budget', 'view') and private.wedding_can(wedding_id, 'finance.advanced'));
create policy contributions_insert on public.contributions for insert to authenticated
  with check (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'));
create policy contributions_update on public.contributions for update to authenticated
  using (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'))
  with check (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'));
create policy contributions_delete on public.contributions for delete to authenticated
  using (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'));

create policy guest_simulations_select on public.guest_simulations for select to authenticated
  using (private.has_access(wedding_id, 'budget', 'view') and private.wedding_can(wedding_id, 'finance.advanced'));
create policy guest_simulations_insert on public.guest_simulations for insert to authenticated
  with check (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'));
create policy guest_simulations_update on public.guest_simulations for update to authenticated
  using (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'))
  with check (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'));
create policy guest_simulations_delete on public.guest_simulations for delete to authenticated
  using (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'));

create policy savings_goals_select on public.savings_goals for select to authenticated
  using (private.has_access(wedding_id, 'budget', 'view') and private.wedding_can(wedding_id, 'finance.advanced'));
create policy savings_goals_insert on public.savings_goals for insert to authenticated
  with check (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'));
create policy savings_goals_update on public.savings_goals for update to authenticated
  using (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'))
  with check (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'));
create policy savings_goals_delete on public.savings_goals for delete to authenticated
  using (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'));

create policy savings_deposits_select on public.savings_deposits for select to authenticated
  using (private.has_access(wedding_id, 'budget', 'view') and private.wedding_can(wedding_id, 'finance.advanced'));
create policy savings_deposits_insert on public.savings_deposits for insert to authenticated
  with check (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'));
create policy savings_deposits_update on public.savings_deposits for update to authenticated
  using (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'))
  with check (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'));
create policy savings_deposits_delete on public.savings_deposits for delete to authenticated
  using (private.has_access(wedding_id, 'budget', 'edit') and private.wedding_can(wedding_id, 'finance.advanced'));

revoke all on function
  private.check_budget_item_shares_total(),
  private.set_budget_item_shares(uuid, uuid, jsonb),
  public.rpc_set_budget_item_shares(uuid, uuid, jsonb)
from public, anon, authenticated;

grant execute on function
  public.rpc_set_budget_item_shares(uuid, uuid, jsonb)
to authenticated, service_role;
