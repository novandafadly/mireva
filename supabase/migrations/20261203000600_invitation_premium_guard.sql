-- Phase 3.3 (P3-3.3, F-20): template premium dijaga di database, bukan hanya di UI.
-- Pemilik dengan izin invitation:edit dapat menulis tabel invitations langsung lewat API,
-- jadi pembatasan harus ada di trigger. Daftar harus sama dengan PREMIUM_TEMPLATE_KEYS
-- di src/invitation/templates/index.ts (dijaga tes paritas).

create function private.invitations_premium_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.template_key in ('daun-botani', 'senja-terakota', 'adat-anggun')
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

create trigger invitations_premium_guard before insert or update on public.invitations
  for each row execute function private.invitations_premium_guard();
