-- Phase 2.2 (M-15): Template Adat 8 Budaya Indonesia & Alur Review Manusia (F-14, D-023).
-- Semua konten awal berstatus `draft` dan `needs_review = true` hingga ditandatangani reviewer.

create table public.content_templates (
  id uuid primary key default gen_random_uuid(),
  custom_key text not null unique check (
    custom_key in ('nasional', 'jawa', 'sunda', 'minang', 'batak', 'bugis', 'betawi', 'bali')
  ),
  title text not null check (length(btrim(title)) between 1 and 120),
  summary text not null default '' check (length(summary) <= 600),
  disclaimer text not null default 'Panduan ini bersifat referensi umum. Verifikasi detail ritual dengan pemuka adat/keluarga serta cek syarat administrasi terbaru ke KUA atau Dinas Dukcapil setempat.',
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  review_status text not null default 'draft' check (review_status in ('draft', 'reviewed')),
  needs_review boolean not null default true,
  reviewed_by text check (reviewed_by is null or length(btrim(reviewed_by)) between 1 and 120),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint content_templates_review_consistent check (
    (review_status = 'draft' and needs_review = true)
    or (review_status = 'reviewed' and needs_review = false and reviewed_by is not null and reviewed_at is not null)
  )
);

create trigger content_templates_set_updated_at
  before update on public.content_templates
  for each row execute function private.set_updated_at();

create function private.mark_template_reviewed(
  p_custom_key text,
  p_reviewer_name text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if btrim(coalesce(p_reviewer_name, '')) = '' then
    raise exception 'reviewer_name_required' using errcode = '22023';
  end if;

  update public.content_templates
  set
    review_status = 'reviewed',
    needs_review = false,
    reviewed_by = btrim(p_reviewer_name),
    reviewed_at = now()
  where custom_key = lower(btrim(p_custom_key));

  if not found then
    raise exception 'template_not_found' using errcode = 'P0001';
  end if;
end;
$$;

create function public.rpc_mark_template_reviewed(
  p_custom_key text,
  p_reviewer_name text
)
returns void
language sql
security definer
set search_path = ''
as $$
  select private.mark_template_reviewed(p_custom_key, p_reviewer_name);
$$;

-- Impor item template adat ke public.checklist_items secara idempoten.
create function private.import_custom_template_items(
  p_wedding_id uuid,
  p_custom_key text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tpl public.content_templates%rowtype;
  v_item jsonb;
  v_key text;
  v_full_key text;
  v_stage text;
  v_kind text;
  v_title text;
  v_desc text;
  v_inserted integer := 0;
  v_sort integer := 0;
begin
  if not private.has_access(p_wedding_id, 'planning', 'edit') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_tpl
  from public.content_templates
  where custom_key = lower(btrim(p_custom_key));

  if not found then
    raise exception 'template_not_found' using errcode = 'P0001';
  end if;

  select coalesce(max(sort_order), 0) into v_sort
  from public.checklist_items
  where wedding_id = p_wedding_id;

  for v_item in select * from jsonb_array_elements(v_tpl.items)
  loop
    v_key := btrim(coalesce(v_item ->> 'key', ''));
    v_stage := coalesce(v_item ->> 'stage', 'm3');
    v_kind := case when (v_item ->> 'kind') = 'admin_docs' then 'admin_docs' else 'adat' end;
    v_title := btrim(coalesce(v_item ->> 'title', ''));
    v_desc := coalesce(v_item ->> 'description', '');
    v_full_key := 'adat:' || v_tpl.custom_key || ':' || v_key;

    if v_key = '' or v_title = '' then
      continue;
    end if;

    if not exists (
      select 1
      from public.checklist_items c
      where c.wedding_id = p_wedding_id
        and c.template_key = v_full_key
    ) then
      v_sort := v_sort + 1;
      insert into public.checklist_items (
        wedding_id,
        stage,
        kind,
        title,
        description,
        source,
        template_key,
        needs_review,
        sort_order
      )
      values (
        p_wedding_id,
        case when v_stage in ('m12', 'm9', 'm6', 'm3', 'm1', 'd7', 'd1', 'd0') then v_stage else 'm3' end,
        v_kind,
        left(v_title, 200),
        left(v_desc, 1000),
        'template',
        v_full_key,
        v_tpl.needs_review,
        v_sort
      );
      v_inserted := v_inserted + 1;
    end if;
  end loop;

  return v_inserted;
end;
$$;

create function public.rpc_import_custom_template(
  p_wedding_id uuid,
  p_custom_key text
)
returns integer
language sql
security definer
set search_path = ''
as $$
  select private.import_custom_template_items(p_wedding_id, p_custom_key);
$$;

-- RLS & Grants (D-026)
alter table public.content_templates enable row level security;

revoke all on public.content_templates from public, anon, authenticated;
grant select on public.content_templates to authenticated;

create policy content_templates_select on public.content_templates
  for select to authenticated
  using (true);

revoke all on function
  private.mark_template_reviewed(text, text),
  public.rpc_mark_template_reviewed(text, text),
  private.import_custom_template_items(uuid, text),
  public.rpc_import_custom_template(uuid, text)
from public, anon, authenticated;

grant execute on function
  private.mark_template_reviewed(text, text),
  public.rpc_mark_template_reviewed(text, text)
to service_role;

grant execute on function
  public.rpc_import_custom_template(uuid, text)
to authenticated, service_role;

-- Seed awal 8 template adat Indonesia (semua berstatus draft / needs_review = true per D-023)
insert into public.content_templates (custom_key, title, summary, items, review_status, needs_review)
values
  (
    'nasional',
    'Nasional / Modern Indonesia',
    'Rangkaian pernikahan umum Indonesia mulai dari lamaran keluarga, pengurusan surat nikah KUA/Catatan Sipil, akad/pemberkatan, hingga resepsi.',
    '[
      {"key":"lamaran","stage":"m6","kind":"adat","title":"Pertemuan keluarga & lamaran resmi","description":"Menyelaraskan tanggal, pembagian peran keluarga, dan konsep acara."},
      {"key":"berkas_n1","stage":"m3","kind":"admin_docs","title":"Urus pengantar RT/RW, Kelurahan (N1-N4) & KUA/Dukcapil","description":"Periksa syarat dokumen terbaru langsung ke kelurahan dan KUA/Catatan Sipil setempat."},
      {"key":"seserahan","stage":"m1","kind":"adat","title":"Siapkan seserahan & mahar","description":"Konfirmasi isi seserahan, hias baki, dan serah terima saat akad/resepsi."},
      {"key":"gladi_mc","stage":"d7","kind":"adat","title":"Technical meeting MC, WO, dan keluarga inti","description":"Finalisasi susunan prosesi, daftar foto keluarga, dan posisi duduk VIP."}
    ]'::jsonb,
    'draft', true
  ),
  (
    'jawa',
    'Adat Jawa',
    'Rangkaian prosesi Jawa klasik seperti siraman, midodareni, panggih (balangan gantal, wiji dadi, sinduran, kacar-kucur, dulangan), dan sungkeman.',
    '[
      {"key":"pemaes","stage":"m6","kind":"adat","title":"Booking perias paes / pemaes & pranatacara","description":"Pastikan gaya paes (Solo Putri / Yogyakarta) dan urutan prosesi disepakati keluarga."},
      {"key":"siraman","stage":"m1","kind":"adat","title":"Siapkan perlengkapan siraman & bleketepe","description":"Kembang setaman, tuwuhan, kendi, bokor, dan daftar 7 sesepuh penyiram."},
      {"key":"midodareni","stage":"d7","kind":"adat","title":"Koordinasi malam midodareni & peningsetan","description":"Atur jadwal kedatangan keluarga calon mempelai pria dan catur wedha."},
      {"key":"panggih","stage":"d1","kind":"adat","title":"Cek uborampe panggih & sungkeman","description":"Gantal, telur, ranupada, kain sindur, kacar-kucur, dan nasi kuning dulangan."}
    ]'::jsonb,
    'draft', true
  ),
  (
    'sunda',
    'Adat Sunda',
    'Rangkaian prosesi Sunda meliputi neundeun omong, ngeuyeuk seureuh, siraman, akad nikah, sawér, meuleum harupat, huap lingkung, dan mapag pangantén.',
    '[
      {"key":"mc_sunda","stage":"m6","kind":"adat","title":"Pilih juru rias siger Sunda & pemandu upacara adat","description":"Konfirmasi tim lengser (mapag pangantén) dan gamelan/degung bila digunakan."},
      {"key":"ngeuyeuk","stage":"m1","kind":"adat","title":"Siapkan perlengkapan ngeuyeuk seureuh & siraman","description":"Daun sirih, pinang, mayang jambe, kain putih, dan daftar sesepuh pembimbing."},
      {"key":"sawer","stage":"d7","kind":"adat","title":"Siapkan bokor sawér, harupat, dan bakakak hayam","description":"Beras kuning, koin, permen, kendi, telur, serta payung geulis untuk sawéran."},
      {"key":"huap_lingkung","stage":"d1","kind":"adat","title":"Koordinasi urutan sawér, buka pintu, dan huap lingkung","description":"Pastikan properti tersedia di sisi panggung sebelum prosesi dimulai."}
    ]'::jsonb,
    'draft', true
  ),
  (
    'minang',
    'Adat Minangkabau',
    'Rangkaian adat Minang seperti maresek, maminang, batuka tando, malam bainai, manjapuik marapulai, baralek, dan tari piring/galombang.',
    '[
      {"key":"ninik_mamak","stage":"m6","kind":"adat","title":"Musyawarah keluarga & Ninik Mamak kedua pihak","description":"Sepakati jadwal maminang, batuka tando, dan tata cara manjapuik marapulai."},
      {"key":"suntiang","stage":"m3","kind":"adat","title":"Booking perias suntiang, pelaminan bagonjong & tari galombang","description":"Cek kenyamanan bobot suntiang dan kebutuhan busana bundo kanduang."},
      {"key":"malam_bainai","stage":"m1","kind":"adat","title":"Siapkan prosesi Malam Bainai","description":"Daun inai, air bungo sataman, kain kuning, dan daftar sesepuh pemakai inai."},
      {"key":"manjapuik","stage":"d7","kind":"adat","title":"Finalisasi rombongan manjapuik marapulai & carano","description":"Susun koordinator rombongan dan perlengkapan sirih dalam carano."}
    ]'::jsonb,
    'draft', true
  ),
  (
    'batak',
    'Adat Batak',
    'Rangkaian adat Batak meliputi marhusip, marhata sinamot, martumpol, pemberkatan, hingga pesta unjuk dan mangulosi bersama Dalihan Na Tolu.',
    '[
      {"key":"marhusip","stage":"m6","kind":"adat","title":"Rapat keluarga (Marhusip & Marhata Sinamot)","description":"Koordinasi parhata, hula-hula, dongan tubu, dan boru terkait sinamot & ulos."},
      {"key":"martumpol","stage":"m3","kind":"admin_docs","title":"Jadwalkan Martumpol & dokumen gereja/Catatan Sipil","description":"Verifikasi syarat katekisasi/konseling pranikah dan berkas pencatatan sipil setempat."},
      {"key":"ulos","stage":"m1","kind":"adat","title":"Siapkan daftar penerima & pemberi Ulos (Ulos Hela dll.)","description":"Catat urutan mangulosi agar durasi pesta unjuk tertib."},
      {"key":"jambar","stage":"d7","kind":"adat","title":"Koordinasi konsumsi adat & pembagian jambar","description":"Pastikan katering adat dan koordinator jambar memahami jumlah undangan."}
    ]'::jsonb,
    'draft', true
  ),
  (
    'bugis',
    'Adat Bugis - Makassar',
    'Rangkaian adat Bugis-Makassar meliputi mammunu/mappese-pese, madduta, mappettuada, mappacci, akad nikah, dan mapparola.',
    '[
      {"key":"mappettuada","stage":"m6","kind":"adat","title":"Musyawarah Madduta & Mappettuada","description":"Menyepakati uang panai, mahar, tanggal mappacci, akad, dan mapparola."},
      {"key":"baju_bodo","stage":"m3","kind":"adat","title":"Siapkan busana Baju Bodo, jas tutup & Indo Botting","description":"Booking Indo Botting (perias adat) serta busana keluarga inti."},
      {"key":"mappacci","stage":"m1","kind":"adat","title":"Persiapkan perlengkapan malam Mappacci","description":"Bantal bersusun, sarung sutra, daun pisang, daun nangka, lilin, dan daun pacci."},
      {"key":"mapparola","stage":"d7","kind":"adat","title":"Atur jadwal rombongan pengantin & Mapparola","description":"Koordinasi transportasi dan bingkisan kunjungan ke kediaman keluarga pria."}
    ]'::jsonb,
    'draft', true
  ),
  (
    'betawi',
    'Adat Betawi',
    'Rangkaian adat Betawi seperti ngedelengin, ngelamar, bawa tande putus, palang pintu, akad nikah, dan resepsi dengan roti buaya.',
    '[
      {"key":"palang_pintu","stage":"m6","kind":"adat","title":"Booking sanggar Palang Pintu & grup rebana ketimpring","description":"Sepakati durasi pantun, atraksi silat, dan lantunan shalawat."},
      {"key":"roti_buaya","stage":"m1","kind":"adat","title":"Pesan Roti Buaya, seserahan & petasan renteng (sesuai izin venue)","description":"Pastikan aturan gedung terkait bunyi-bunyian sebelum Hari-H."},
      {"key":"busana_betawi","stage":"m3","kind":"adat","title":"Fitting busana Rias Besar / Dandanan Care Haji & Care None","description":"Konfirmasi detail mahkota siangko dan aksesori mempelai."},
      {"key":"buka_palang","stage":"d7","kind":"adat","title":"Gladi urutan kedatangan rombongan & Palang Pintu","description":"Atur titik berkumpul rombongan pria dan posisi panggung sambutan."}
    ]'::jsonb,
    'draft', true
  ),
  (
    'bali',
    'Adat Bali',
    'Rangkaian adat Bali (Pawiwahan) meliputi memadik, penentuan dewasa ayu, mebyakala/mabyakaonan, natab banten, dan resepsi keluarga.',
    '[
      {"key":"dewasa_ayu","stage":"m6","kind":"adat","title":"Konsultasi Dewasa Ayu & koordinasi Banjar setempat","description":"Pastikan hari baik (dewasa ayu) dan koordinasi dengan pemuka adat/banjar."},
      {"key":"banten","stage":"m1","kind":"adat","title":"Pesan perlengkapan Banten Pawiwahan & Mebyakala","description":"Koordinasi dengan tukang banten dan Sulinggih/Pemangku yang memimpin upacara."},
      {"key":"payas_agung","stage":"m3","kind":"adat","title":"Fitting busana Payas Agung / Payas Madya","description":"Siapkan busana mempelai serta seragam adat keluarga inti."},
      {"key":"catatan_sipil_bali","stage":"m3","kind":"admin_docs","title":"Siapkan berkas pencatatan perkawinan ke Dinas Dukcapil","description":"Cek persyaratan surat keterangan perkawinan agama dan dokumen administrasi terbaru."}
    ]'::jsonb,
    'draft', true
  );
