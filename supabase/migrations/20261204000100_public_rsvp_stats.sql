-- Statistik RSVP publik (agregat saja) untuk buku tamu undangan.
-- Tanpa nama, token, atau data per tamu; hanya undangan terbit pada wedding aktif.
-- Dipanggil server (service_role) lewat halaman /u/[slug].

create function private.public_rsvp_stats(p_slug text)
returns table (
  attending_guests integer,
  attending_pax integer,
  declined_guests integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with target as (
    select w.id as wedding_id
    from public.invitations inv
    join public.weddings w on w.id = inv.wedding_id
    where lower(inv.slug::text) = lower(btrim(coalesce(p_slug, '')))
      and inv.status = 'published'
      and w.status = 'active'
  ),
  per_guest as (
    select
      r.guest_id,
      bool_or(r.status = 'attending') as attending,
      coalesce(max(r.pax_count) filter (where r.status = 'attending'), 0) as pax
    from public.rsvps r
    join target t on t.wedding_id = r.wedding_id
    group by r.guest_id
  )
  select s.attending_guests, s.attending_pax, s.declined_guests
  from (
    select
      (count(*) filter (where attending))::integer as attending_guests,
      (coalesce(sum(pax) filter (where attending), 0))::integer as attending_pax,
      (count(*) filter (where not attending))::integer as declined_guests
    from per_guest
  ) s
  where exists (select 1 from target);
$$;

create function public.rpc_public_rsvp_stats(p_slug text)
returns table (
  attending_guests integer,
  attending_pax integer,
  declined_guests integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select * from private.public_rsvp_stats(p_slug);
$$;

revoke all on function
  private.public_rsvp_stats(text),
  public.rpc_public_rsvp_stats(text)
from public, anon, authenticated;
grant execute on function
  private.public_rsvp_stats(text),
  public.rpc_public_rsvp_stats(text)
to service_role;
