-- Paket E.3 + Audio Undangan + Batal Tagihan Pending
-- 1. Izinkan unggah audio (MP3, M4A/MP4, OGG, maks. 5 MB sesuai file_size_limit) di bucket publik
--    `invitation-media` (memakai ulang RLS private.invitation_media_access & pembersihan hapus wedding).
-- 2. RPC `public.rpc_cancel_pending_order` khusus owner untuk membatalkan tagihan berstatus `pending`.
-- 3. Hardening ACL `private.*`: cabut EXECUTE dari public/anon/authenticated untuk 4 fungsi trigger
--    serta kunci default privileges untuk fungsi baru di schema `private`.

-- ---------------------------------------------------------------------------
-- 1. Perluas allowed_mime_types bucket `invitation-media` untuk audio latar
-- ---------------------------------------------------------------------------
update storage.buckets
set allowed_mime_types = array[
  'image/jpeg', 'image/png', 'image/webp', 'image/heic',
  'audio/mpeg', 'audio/mp4', 'audio/ogg'
]
where id = 'invitation-media';

-- ---------------------------------------------------------------------------
-- 2. RPC pembatalan tagihan `pending` oleh owner wedding
-- ---------------------------------------------------------------------------
create or replace function private.cancel_pending_order(
  p_wedding_id uuid,
  p_order_id uuid
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_status text;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not private.is_owner(p_wedding_id) then
    raise exception 'owner_only' using errcode = '42501';
  end if;

  select o.status into v_status
  from public.orders o
  where o.id = p_order_id and o.wedding_id = p_wedding_id
  for update;

  if v_status is null then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;
  if v_status <> 'pending' then
    raise exception 'order_not_pending' using errcode = '22023';
  end if;

  update public.orders
  set status = 'cancelled', updated_at = now()
  where id = p_order_id and wedding_id = p_wedding_id;

  perform private.write_audit_log(
    p_wedding_id, 'user', v_user_id::text, 'billing.cancelled_by_owner',
    'order', p_order_id::text,
    jsonb_build_object('from', v_status, 'target', 'cancelled')
  );

  return 'cancelled';
end;
$$;

create or replace function public.rpc_cancel_pending_order(
  p_wedding_id uuid,
  p_order_id uuid
)
returns text
language sql
security definer
set search_path = ''
as $$
  select private.cancel_pending_order(p_wedding_id, p_order_id);
$$;

revoke all on function
  private.cancel_pending_order(uuid, uuid),
  public.rpc_cancel_pending_order(uuid, uuid)
from public, anon, authenticated;

grant execute on function
  public.rpc_cancel_pending_order(uuid, uuid)
to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Hardening ACL fungsi trigger di schema `private` + default privileges
-- ---------------------------------------------------------------------------
revoke all on function
  private.invitations_premium_guard(),
  private.seserahan_limits_guard(),
  private.seserahan_budget_link_guard(),
  private.album_photos_update_guard()
from public, anon, authenticated;

alter default privileges in schema private
  revoke all on functions from public, anon, authenticated;
