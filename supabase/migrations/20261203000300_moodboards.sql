-- Phase 3.1 (M-20, P3-3.1): moodboard dan palet ke tema undangan (F-18).
-- Gambar disimpan di bucket `wedding-files` folder `moodboard` (izin diatur M-19).
-- Lihat docs/plan/05 §3.

create table public.moodboards (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 80),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, wedding_id)
);
create index moodboards_wedding_idx on public.moodboards (wedding_id, sort_order, created_at);
create trigger moodboards_set_updated_at before update on public.moodboards
  for each row execute function private.set_updated_at();

create table public.moodboard_images (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  moodboard_id uuid not null,
  path text not null unique check (length(path) <= 300),
  caption text not null default '' check (length(caption) <= 200),
  -- Palet hasil ekstraksi di klien: maksimal 6 hex #rrggbb.
  palette jsonb not null default '[]'::jsonb
    check (
      jsonb_typeof(palette) = 'array' and jsonb_array_length(palette) <= 6
      and not jsonb_path_exists(palette, '$[*] ? (@.type() != "string" || !(@ like_regex "^#[0-9a-f]{6}$"))')
    ),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint moodboard_images_board_fkey foreign key (moodboard_id, wedding_id)
    references public.moodboards (id, wedding_id) on delete cascade,
  constraint moodboard_images_path_scope check (
    path like wedding_id::text || '/moodboard/%'
  )
);
create index moodboard_images_board_idx on public.moodboard_images (moodboard_id, sort_order, created_at);

-- Batas gambar per wedding: mencegah penyalahgunaan penyimpanan.
create function private.moodboard_images_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('moodboard_images:' || new.wedding_id::text));
  if (select count(*) from public.moodboard_images i where i.wedding_id = new.wedding_id) >= 60 then
    raise exception 'moodboard_image_limit';
  end if;
  return new;
end;
$$;
create trigger moodboard_images_guard before insert on public.moodboard_images
  for each row execute function private.moodboard_images_guard();

alter table public.moodboards enable row level security;
alter table public.moodboard_images enable row level security;
revoke all on public.moodboards, public.moodboard_images from public, anon, authenticated;
grant select, insert, update, delete on public.moodboards, public.moodboard_images to authenticated;

create policy moodboards_select on public.moodboards for select to authenticated
  using (private.has_access(wedding_id, 'moodboard', 'view'));
create policy moodboards_insert on public.moodboards for insert to authenticated
  with check (private.has_access(wedding_id, 'moodboard', 'edit'));
create policy moodboards_update on public.moodboards for update to authenticated
  using (private.has_access(wedding_id, 'moodboard', 'edit'))
  with check (private.has_access(wedding_id, 'moodboard', 'edit'));
create policy moodboards_delete on public.moodboards for delete to authenticated
  using (private.has_access(wedding_id, 'moodboard', 'edit'));

create policy moodboard_images_select on public.moodboard_images for select to authenticated
  using (private.has_access(wedding_id, 'moodboard', 'view'));
create policy moodboard_images_insert on public.moodboard_images for insert to authenticated
  with check (private.has_access(wedding_id, 'moodboard', 'edit'));
create policy moodboard_images_update on public.moodboard_images for update to authenticated
  using (private.has_access(wedding_id, 'moodboard', 'edit'))
  with check (private.has_access(wedding_id, 'moodboard', 'edit'));
create policy moodboard_images_delete on public.moodboard_images for delete to authenticated
  using (private.has_access(wedding_id, 'moodboard', 'edit'));

-- ---------------------------------------------------------------------------
-- Terapkan palet ke tema undangan. RBAC ganda: moodboard:edit DAN invitation:edit.
-- ---------------------------------------------------------------------------
create function private.apply_moodboard_theme(p_wedding_id uuid, p_theme jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key text;
begin
  if auth.uid() is null or not private.has_access(p_wedding_id, 'moodboard', 'edit') then
    raise exception 'moodboard_edit_required' using errcode = '42501';
  end if;
  if not private.has_access(p_wedding_id, 'invitation', 'edit') then
    raise exception 'invitation_edit_required' using errcode = '42501';
  end if;

  if jsonb_typeof(p_theme) <> 'object' then
    raise exception 'invalid_theme' using errcode = '22023';
  end if;
  for v_key in select jsonb_object_keys(p_theme) loop
    if v_key not in ('accent', 'accentSoft', 'pageBg')
       or jsonb_typeof(p_theme -> v_key) <> 'string'
       or (p_theme ->> v_key) !~ '^#[0-9a-f]{6}$' then
      raise exception 'invalid_theme' using errcode = '22023';
    end if;
  end loop;
  if (select count(*) from jsonb_object_keys(p_theme)) <> 3 then
    raise exception 'invalid_theme' using errcode = '22023';
  end if;

  update public.invitations set theme = p_theme where wedding_id = p_wedding_id;
  if not found then
    raise exception 'invitation_not_found' using errcode = 'P0002';
  end if;
end;
$$;

create function public.rpc_apply_moodboard_theme(p_wedding_id uuid, p_theme jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  select private.apply_moodboard_theme(p_wedding_id, p_theme);
$$;

revoke all on function
  private.apply_moodboard_theme(uuid, jsonb),
  public.rpc_apply_moodboard_theme(uuid, jsonb),
  private.moodboard_images_guard()
from public, anon, authenticated;
grant execute on function
  private.apply_moodboard_theme(uuid, jsonb),
  public.rpc_apply_moodboard_theme(uuid, jsonb)
to authenticated;
