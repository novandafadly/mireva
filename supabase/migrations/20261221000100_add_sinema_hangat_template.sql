-- D-041: Tambah template premium baru `sinema-hangat` tanpa mengubah 5 template lama.
-- Daftar premium harus sama dengan PREMIUM_TEMPLATE_KEYS di src/invitation/templates/index.ts
-- (dijaga tes paritas di schema.test.ts dan sinema-hangat.test.ts).

do $$
declare
  v_con text;
begin
  for v_con in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'invitations'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%template_key%'
  loop
    execute format('alter table public.invitations drop constraint %I', v_con);
  end loop;
end;
$$;

alter table public.invitations
  add constraint invitations_template_key_check
  check (template_key in (
    'kertas-klasik',
    'daun-botani',
    'senja-terakota',
    'minimalis-modern',
    'adat-anggun',
    'sinema-hangat'
  ));

create or replace function private.invitations_premium_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.template_key in ('daun-botani', 'senja-terakota', 'adat-anggun', 'sinema-hangat')
     and (tg_op = 'INSERT' or new.template_key is distinct from old.template_key)
     and (
       select coalesce((w.limits -> 'invitation.premium_templates') = 'true'::jsonb, false)
       from public.weddings w where w.id = new.wedding_id
     ) is not true then
    raise exception 'premium_template_required' using errcode = '42501';
  end if;
  return new;
end;
$$;
