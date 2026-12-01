-- Seed sintetis modular untuk pengembangan lokal & staging (DILARANG di produksi).
-- Menggunakan UUID deterministik dan data fiktif tanpa PII nyata.

do $$
declare
  v_owner_id uuid := '11111111-1111-4111-8111-111111111111';
  v_collab_id uuid := '22222222-2222-4222-8222-222222222222';
  v_wedding_id uuid := '33333333-3333-4333-8333-333333333333';
  v_owner_member_id uuid := '44444444-4444-4444-8444-444444444444';
  v_collab_member_id uuid := '55555555-5555-4555-8555-555555555555';
  v_session_akad uuid := '66666666-6666-4666-8666-666666666661';
  v_session_resepsi uuid := '66666666-6666-4666-8666-666666666662';
  v_cat_catering uuid := '77777777-7777-4777-8777-777777777771';
  v_cat_venue uuid := '77777777-7777-4777-8777-777777777772';
  v_item_catering uuid := '88888888-8888-4888-8888-888888888881';
  v_item_venue uuid := '88888888-8888-4888-8888-888888888882';
  v_beta_limits jsonb;
begin
  -- 1. Akun uji sintetis (trigger auth.users otomatis membuat public.profiles).
  insert into auth.users (id, email, raw_user_meta_data)
  values
    (v_owner_id, 'rina.demo@example.com', '{"full_name": "Rina Demo"}'::jsonb),
    (v_collab_id, 'budi.panitia@example.com', '{"full_name": "Budi Panitia"}'::jsonb)
  on conflict (id) do nothing;

  select limits into v_beta_limits from public.plans where key = 'beta';

  -- 2. Satu wedding contoh lengkap.
  insert into public.weddings (
    id, display_name, partner_a_name, partner_b_name,
    date_start, date_is_final, city, timezone, customs,
    guest_estimate, total_budget, ceremony_type, plan, limits, created_by
  ) values (
    v_wedding_id, 'Rina & Dimas (Demo)', 'Rina', 'Dimas',
    date '2027-06-12', true, 'Bandung', 'Asia/Jakarta', array['sunda'],
    300, 150000000, 'akad', 'beta', v_beta_limits, v_owner_id
  )
  on conflict (id) do nothing;

  insert into public.wedding_members (id, wedding_id, user_id, role, permissions)
  values
    (v_owner_member_id, v_wedding_id, v_owner_id, 'owner', '{}'::jsonb),
    (v_collab_member_id, v_wedding_id, v_collab_id, 'collaborator', '{"planning": "edit", "budget": "view"}'::jsonb)
  on conflict (id) do nothing;

  -- 3. Sesi acara (Akad & Resepsi).
  insert into public.event_sessions (id, wedding_id, kind, name, starts_at, ends_at, sort_order)
  values
    (v_session_akad, v_wedding_id, 'akad', 'Akad Nikah', '2027-06-12T01:00:00Z', '2027-06-12T03:00:00Z', 0),
    (v_session_resepsi, v_wedding_id, 'resepsi', 'Resepsi', '2027-06-12T04:00:00Z', '2027-06-12T07:00:00Z', 1)
  on conflict (id) do nothing;

  -- 4. Contoh checklist & rundown.
  insert into public.checklist_items (
    id, wedding_id, stage, kind, title, status, due_date, assignee_member_id, source, sort_order
  ) values
    ('99999999-9999-4999-8999-999999999991', v_wedding_id, 'm6', 'general', 'Kunci gedung resepsi', 'done', date '2026-12-15', v_owner_member_id, 'manual', 0),
    ('99999999-9999-4999-8999-999999999992', v_wedding_id, 'm3', 'general', 'Food tasting katering utama', 'in_progress', date '2027-03-10', v_collab_member_id, 'manual', 1)
  on conflict (id) do nothing;

  insert into public.rundown_items (
    id, wedding_id, event_session_id, title, starts_at, duration_min, pic_text, pic_member_id, location, sort_order
  ) values
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', v_wedding_id, v_session_akad, 'Ijab Kabul', '2027-06-12T01:30:00Z', 30, 'Keluarga Inti', v_owner_member_id, 'Pendopo Utama', 0),
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', v_wedding_id, v_session_resepsi, 'Penerimaan Tamu', '2027-06-12T04:00:00Z', 120, 'Tim Penerima Tamu', v_collab_member_id, 'Ballroom', 1)
  on conflict (id) do nothing;

  -- 5. Contoh kategori, item anggaran, dan jadwal pembayaran.
  insert into public.budget_categories (id, wedding_id, name, template_key, sort_order)
  values
    (v_cat_catering, v_wedding_id, 'Katering', 'catering', 0),
    (v_cat_venue, v_wedding_id, 'Gedung & Dekorasi', 'venue', 1)
  on conflict (id) do nothing;

  insert into public.budget_items (
    id, wedding_id, category_id, name, pricing_mode, estimated_amount, unit_price, pax_basis, sort_order
  ) values
    (v_item_catering, v_wedding_id, v_cat_catering, 'Buffet 300 pax', 'per_pax', 0, 180000, 'guest_estimate', 0),
    (v_item_venue, v_wedding_id, v_cat_venue, 'Sewa Gedung Utama', 'fixed', 45000000, null, null, 1)
  on conflict (id) do nothing;

  insert into public.payments (
    id, wedding_id, budget_item_id, label, kind, amount, status, due_date, paid_at, method
  ) values
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', v_wedding_id, v_item_venue, 'DP Gedung 30%', 'dp', 13500000, 'paid', date '2026-12-10', date '2026-12-08', 'Transfer BCA'),
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', v_wedding_id, v_item_catering, 'DP Katering', 'dp', 15000000, 'scheduled', date '2027-02-01', null, 'Transfer Bank')
  on conflict (id) do nothing;
end $$;
