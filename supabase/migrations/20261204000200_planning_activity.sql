-- Instrumentasi perencanaan (wedge D-036): hitungan aktivitas harian per wedding dan area.
-- Minimisasi data (UU PDP): hanya wedding_id, hari, area, dan hitungan. Tanpa aktor, nama, atau isi.
-- Hanya aksi pengguna login (auth.uid() terisi) yang dihitung; cron dan seed sistem tidak.
-- Definisi "aktif" ada di docs/product/success-criteria.md.

create table public.planning_activity (
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  day date not null,
  area text not null check (area in ('budget', 'vendors', 'checklist', 'guests', 'sessions', 'rundown')),
  touches integer not null default 1 check (touches > 0),
  primary key (wedding_id, day, area)
);

alter table public.planning_activity enable row level security;
revoke all on public.planning_activity from public, anon, authenticated;
grant select, insert, update, delete on public.planning_activity to service_role;

create function private.record_planning_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return null;
  end if;

  insert into public.planning_activity (wedding_id, day, area)
  values (new.wedding_id, (now() at time zone 'Asia/Jakarta')::date, tg_argv[0])
  on conflict (wedding_id, day, area)
  do update set touches = public.planning_activity.touches + 1;

  return null;
end;
$$;

revoke all on function private.record_planning_activity() from public, anon, authenticated;

create trigger planning_activity_budget
  after insert or update on public.budget_items
  for each row execute function private.record_planning_activity('budget');
create trigger planning_activity_vendors
  after insert or update on public.vendors
  for each row execute function private.record_planning_activity('vendors');
create trigger planning_activity_checklist
  after insert or update on public.checklist_items
  for each row execute function private.record_planning_activity('checklist');
create trigger planning_activity_guests
  after insert or update on public.guests
  for each row execute function private.record_planning_activity('guests');
create trigger planning_activity_sessions
  after insert or update on public.event_sessions
  for each row execute function private.record_planning_activity('sessions');
create trigger planning_activity_rundown
  after insert or update on public.rundown_items
  for each row execute function private.record_planning_activity('rundown');

-- Laporan aktivasi per wedding aktif yang dibuat sejak p_since. Dipakai pemilik produk lewat
-- service_role. Milestone dinilai dalam 14 hari sejak wedding dibuat; "kembali" berarti ada
-- aktivitas pada hari ke-7 atau lebih sejak pembuatan dalam 28 hari pertama.
create function private.planning_activation_report(p_since date)
returns table (
  wedding_id uuid,
  created_on date,
  budget_filled boolean,
  vendor_recorded boolean,
  session_with_guests boolean,
  activated boolean,
  active_days integer,
  returned_next_week boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with base as (
    select w.id, (w.created_at at time zone 'Asia/Jakarta')::date as created_on,
           w.created_at
    from public.weddings w
    where w.status = 'active'
      and (w.created_at at time zone 'Asia/Jakarta')::date >= p_since
  ),
  act as (
    select a.wedding_id,
           count(distinct a.day)::integer as active_days,
           bool_or(a.day >= b.created_on + 7 and a.day <= b.created_on + 28) as returned
    from public.planning_activity a
    join base b on b.id = a.wedding_id
    group by a.wedding_id
  ),
  m as (
    select b.id,
      exists (select 1 from public.budget_items i
              where i.wedding_id = b.id and i.created_at <= b.created_at + interval '14 days') as budget_filled,
      exists (select 1 from public.vendors v
              where v.wedding_id = b.id and v.created_at <= b.created_at + interval '14 days') as vendor_recorded,
      exists (select 1 from public.event_sessions s
              where s.wedding_id = b.id
                and s.created_at <= b.created_at + interval '14 days'
                and exists (select 1 from public.guests g where g.wedding_id = b.id)) as session_with_guests
    from base b
  )
  select b.id, b.created_on, m.budget_filled, m.vendor_recorded, m.session_with_guests,
         (m.budget_filled and m.vendor_recorded and m.session_with_guests) as activated,
         coalesce(act.active_days, 0), coalesce(act.returned, false)
  from base b
  join m on m.id = b.id
  left join act on act.wedding_id = b.id
  order by b.created_on, b.id;
$$;

create function public.rpc_planning_activation_report(p_since date)
returns table (
  wedding_id uuid,
  created_on date,
  budget_filled boolean,
  vendor_recorded boolean,
  session_with_guests boolean,
  activated boolean,
  active_days integer,
  returned_next_week boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select * from private.planning_activation_report(p_since);
$$;

revoke all on function
  private.planning_activation_report(date),
  public.rpc_planning_activation_report(date)
from public, anon, authenticated;
grant execute on function
  private.planning_activation_report(date),
  public.rpc_planning_activation_report(date)
to service_role;
