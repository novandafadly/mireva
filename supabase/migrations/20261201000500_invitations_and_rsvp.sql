-- Modul 1.7 (M-11): invitations, rsvps, guest_messages, bucket publik invitation-media,
-- service RPC submit_rsvp & mark_invitation_opened, dan pembaruan view guest_status.
-- Lihat docs/SPEC.md bagian 4.1 & 5, serta docs/plan/03-phase-1-mvp-completion.md §5.

-- ---------------------------------------------------------------------------
-- Bucket publik invitation-media (hanya gambar, tolak HTML & SVG)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'invitation-media', 'invitation-media', true, 5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create function private.invitation_media_access(p_name text, p_level text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select case
    when p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/.+$'
      then private.has_access(split_part(p_name, '/', 1)::uuid, 'invitation', p_level)
    else false
  end;
$$;

create policy invitation_media_select on storage.objects for select to anon, authenticated
  using (bucket_id = 'invitation-media');
create policy invitation_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'invitation-media' and private.invitation_media_access(name, 'edit'));
create policy invitation_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'invitation-media' and private.invitation_media_access(name, 'edit'));

-- ---------------------------------------------------------------------------
-- Undangan digital (1 per wedding)
-- ---------------------------------------------------------------------------
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null unique references public.weddings (id) on delete cascade,
  slug extensions.citext not null unique
    check (slug::text ~ '^[a-z0-9]([a-z0-9-]{1,38}[a-z0-9])$')
    check (lower(slug::text) not in (
      'admin', 'api', 'app', 'auth', 'crew', 'daftar', 'demo', 'gabung',
      'harga', 'health', 'help', 'layar', 'login', 'lupa-sandi', 'masuk',
      'pengaturan', 'privasi', 'privacy', 'public', 'rsvp', 'signup',
      'status', 'support', 'syarat', 'terms', 'u', 'undangan', 'www'
    )),
  template_key text not null default 'kertas-klasik'
    check (template_key in (
      'kertas-klasik', 'daun-botani', 'senja-terakota', 'minimalis-modern', 'adat-anggun'
    )),
  status text not null default 'draft' check (status in ('draft', 'published')),
  theme jsonb not null default '{}'::jsonb check (jsonb_typeof(theme) = 'object'),
  sections jsonb not null default '[]'::jsonb check (jsonb_typeof(sections) = 'array'),
  rsvp_deadline timestamptz,
  wa_message_template text not null default '' check (length(wa_message_template) <= 1000),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger invitations_set_updated_at before update on public.invitations
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- RSVP per sesi acara (hanya ditulis lewat RPC server)
-- ---------------------------------------------------------------------------
create table public.rsvps (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  guest_id uuid not null,
  event_session_id uuid not null,
  status text not null check (status in ('attending', 'declined')),
  pax_count integer not null check (pax_count >= 0 and pax_count <= 50),
  responded_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (guest_id, event_session_id),
  constraint rsvps_declined_pax_zero check (
    (status = 'declined' and pax_count = 0) or (status = 'attending' and pax_count >= 1)
  ),
  constraint rsvps_guest_fkey
    foreign key (guest_id, wedding_id)
    references public.guests (id, wedding_id)
    on delete cascade,
  constraint rsvps_session_fkey
    foreign key (event_session_id, wedding_id)
    references public.event_sessions (id, wedding_id)
    on delete cascade
);

create index rsvps_wedding_session_idx on public.rsvps (wedding_id, event_session_id, status);

create trigger rsvps_set_updated_at before update on public.rsvps
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Ucapan & doa tamu (moderasi is_hidden oleh invitation:edit)
-- ---------------------------------------------------------------------------
create table public.guest_messages (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  guest_id uuid not null,
  display_name text not null check (length(btrim(display_name)) between 1 and 120),
  message text not null check (length(btrim(message)) between 1 and 500),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint guest_messages_guest_fkey
    foreign key (guest_id, wedding_id)
    references public.guests (id, wedding_id)
    on delete cascade
);

create index guest_messages_wedding_idx
  on public.guest_messages (wedding_id, is_hidden, created_at desc);

-- Security invoker: memeriksa current_user agar klien hanya bisa mengubah is_hidden.
create function private.guest_messages_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon')
    and (to_jsonb(new) - 'is_hidden' - 'updated_at')
      <> (to_jsonb(old) - 'is_hidden' - 'updated_at') then
    raise exception 'only_is_hidden_editable' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guest_messages_guard before update on public.guest_messages
  for each row execute function private.guest_messages_guard();
create trigger guest_messages_set_updated_at before update on public.guest_messages
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Service RPC: mark_invitation_opened & submit_rsvp
-- ---------------------------------------------------------------------------
create function private.mark_invitation_opened(p_invite_token text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_guest_id uuid;
begin
  if p_invite_token is null or length(p_invite_token) < 22 then
    return false;
  end if;

  select g.id into v_guest_id
  from public.guests g
  join public.weddings w on w.id = g.wedding_id
  join public.invitations i on i.wedding_id = g.wedding_id
  where g.invite_token = p_invite_token
    and w.status = 'active'
    and i.status = 'published';

  if not found then
    return false;
  end if;

  update public.guests
  set opened_at = coalesce(opened_at, now())
  where id = v_guest_id;

  return true;
end;
$$;

create function private.submit_rsvp(
  p_invite_token text,
  p_responses jsonb,
  p_display_name text default null,
  p_message text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_guest record;
  v_entry jsonb;
  v_session_id uuid;
  v_status text;
  v_pax integer;
  v_attending_count integer;
  v_clean_message text;
  v_clean_name text;
begin
  if p_invite_token is null or length(p_invite_token) < 22 then
    raise exception 'invalid_token' using errcode = 'P0001';
  end if;

  select
    g.id as guest_id,
    g.wedding_id,
    g.name as guest_name,
    g.pax_quota,
    g.qr_token,
    i.status as invitation_status,
    i.rsvp_deadline,
    w.status as wedding_status
  into v_guest
  from public.guests g
  join public.weddings w on w.id = g.wedding_id
  join public.invitations i on i.wedding_id = g.wedding_id
  where g.invite_token = p_invite_token;

  if not found then
    raise exception 'invalid_token' using errcode = 'P0001';
  end if;

  if v_guest.wedding_status <> 'active' or v_guest.invitation_status <> 'published' then
    raise exception 'invitation_not_published' using errcode = 'P0001';
  end if;

  if v_guest.rsvp_deadline is not null and now() > v_guest.rsvp_deadline then
    raise exception 'rsvp_deadline_passed' using errcode = 'P0001';
  end if;

  if p_responses is null
    or jsonb_typeof(p_responses) <> 'array'
    or jsonb_array_length(p_responses) = 0 then
    raise exception 'invalid_responses' using errcode = '22023';
  end if;

  for v_entry in select value from jsonb_array_elements(p_responses) loop
    v_session_id := (v_entry ->> 'event_session_id')::uuid;
    v_status := v_entry ->> 'status';
    v_pax := coalesce((v_entry ->> 'pax_count')::integer, 0);

    if v_status not in ('attending', 'declined') then
      raise exception 'invalid_rsvp_status' using errcode = '22023';
    end if;

    if not exists (
      select 1 from public.guest_sessions gs
      where gs.wedding_id = v_guest.wedding_id
        and gs.guest_id = v_guest.guest_id
        and gs.event_session_id = v_session_id
    ) then
      raise exception 'session_not_invited' using errcode = 'P0001';
    end if;

    if v_status = 'declined' then
      v_pax := 0;
    else
      if v_pax < 1 or v_pax > v_guest.pax_quota then
        raise exception 'pax_exceeds_quota' using errcode = 'P0001';
      end if;
    end if;

    insert into public.rsvps (
      wedding_id, guest_id, event_session_id, status, pax_count, responded_at
    )
    values (
      v_guest.wedding_id, v_guest.guest_id, v_session_id, v_status, v_pax, now()
    )
    on conflict (guest_id, event_session_id)
    do update set
      status = excluded.status,
      pax_count = excluded.pax_count,
      responded_at = now();
  end loop;

  update public.guests
  set opened_at = coalesce(opened_at, now())
  where id = v_guest.guest_id;

  v_clean_message := btrim(coalesce(p_message, ''));
  if v_clean_message <> '' then
    if length(v_clean_message) > 500 then
      raise exception 'message_too_long' using errcode = '22023';
    end if;
    v_clean_name := coalesce(nullif(btrim(coalesce(p_display_name, '')), ''), v_guest.guest_name);
    insert into public.guest_messages (wedding_id, guest_id, display_name, message)
    values (v_guest.wedding_id, v_guest.guest_id, left(v_clean_name, 120), v_clean_message);
  end if;

  select count(*) into v_attending_count
  from public.rsvps r
  where r.guest_id = v_guest.guest_id
    and r.status = 'attending';

  return jsonb_build_object(
    'guest_id', v_guest.guest_id,
    'attending_count', v_attending_count,
    'qr_token', case when v_attending_count > 0 then v_guest.qr_token else null end
  );
end;
$$;

-- Wrapper tipis di public: HANYA untuk service_role (D-026, Vol. 02 §3 #7).
create function public.rpc_mark_invitation_opened(p_invite_token text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select private.mark_invitation_opened(p_invite_token);
$$;

create function public.rpc_submit_rsvp(
  p_invite_token text,
  p_responses jsonb,
  p_display_name text default null,
  p_message text default null
)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select private.submit_rsvp(p_invite_token, p_responses, p_display_name, p_message);
$$;

-- ---------------------------------------------------------------------------
-- Pembaruan view guest_status (menambahkan prioritas RSVP di atas opened/sent)
-- ---------------------------------------------------------------------------
create or replace view public.guest_status
with (security_invoker = true) as
select
  g.id as guest_id,
  g.wedding_id,
  case
    when exists (
      select 1 from public.rsvps r
      where r.guest_id = g.id and r.status = 'attending'
    ) then 'rsvp_attending'
    when exists (
      select 1 from public.rsvps r
      where r.guest_id = g.id
    ) then 'rsvp_declined'
    when g.opened_at is not null then 'opened'
    when g.sent_at is not null then 'sent'
    else 'not_sent'
  end as status
from public.guests g;

-- ---------------------------------------------------------------------------
-- Hak (D-026)
-- ---------------------------------------------------------------------------
revoke all on public.invitations, public.rsvps, public.guest_messages
  from public, anon, authenticated;
grant select, insert, update, delete on public.invitations to authenticated;
-- rsvps: baca saja untuk klien, tulis eksklusif lewat service_role RPC.
grant select on public.rsvps to authenticated;
-- guest_messages: baca + update (hanya is_hidden lewat trigger guard).
grant select, update on public.guest_messages to authenticated;

revoke all on function
  private.invitation_media_access(text, text),
  private.guest_messages_guard(),
  private.mark_invitation_opened(text),
  private.submit_rsvp(text, jsonb, text, text),
  public.rpc_mark_invitation_opened(text),
  public.rpc_submit_rsvp(text, jsonb, text, text)
from public, anon, authenticated;

grant execute on function private.invitation_media_access(text, text) to authenticated;
grant execute on function
  private.mark_invitation_opened(text),
  private.submit_rsvp(text, jsonb, text, text),
  public.rpc_mark_invitation_opened(text),
  public.rpc_submit_rsvp(text, jsonb, text, text)
to service_role;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.invitations enable row level security;
alter table public.rsvps enable row level security;
alter table public.guest_messages enable row level security;

create policy invitations_select on public.invitations for select to authenticated
  using (private.has_access(wedding_id, 'invitation', 'view'));
create policy invitations_insert on public.invitations for insert to authenticated
  with check (private.has_access(wedding_id, 'invitation', 'edit'));
create policy invitations_update on public.invitations for update to authenticated
  using (private.has_access(wedding_id, 'invitation', 'edit'))
  with check (private.has_access(wedding_id, 'invitation', 'edit'));
create policy invitations_delete on public.invitations for delete to authenticated
  using (private.has_access(wedding_id, 'invitation', 'edit'));

create policy rsvps_select on public.rsvps for select to authenticated
  using (private.has_access(wedding_id, 'guests', 'view'));

create policy guest_messages_select on public.guest_messages for select to authenticated
  using (
    private.has_access(wedding_id, 'guests', 'view')
    or private.has_access(wedding_id, 'invitation', 'view')
  );
create policy guest_messages_update on public.guest_messages for update to authenticated
  using (private.has_access(wedding_id, 'invitation', 'edit'))
  with check (private.has_access(wedding_id, 'invitation', 'edit'));
