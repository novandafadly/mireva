# Status Proyek dan Dokumen Serah Terima (Handoff) — Mireva

**Tanggal pembaruan:** 24 Desember 2026  
**Branch utama:** `main` (lihat `git log` untuk commit terbaru; hash tidak dicatat di sini karena cepat basi)  
**Posisi pengembangan:** Kode **Gate G0, Phase 1, Phase 2, Phase 3, redesign D-042, Paket B (PR #86), Paket A (PR #87), dan Paket D (PR #88)** telah selesai dan ter-merge ke `main`. **Phase 4 (Wedding Organizer, referral, admin panel, layar sapa, offline penuh) belum dimulai** dan tidak boleh dimulai sebelum validasi produk, gladi G1, dan gerbang komersial G3 tuntas.

Dokumen ini menjadi titik masuk serah terima bagi pemilik produk, insinyur, maupun sesi AI berikutnya agar dapat langsung memahami apa yang sudah jadi, apa yang masih menggantung di branch, dan keputusan/akun apa yang sedang menunggu pemilik.

---

## 1. Apa yang Sudah Selesai dan Ter-merge ke `main`

Seluruh kode modul dari fondasi hingga Phase 3 sudah ter-merge ke `main` dengan pengujian unit (Vitest), basis data/RLS (pgTAP), E2E + aksesibilitas (`Playwright` + `axe-core`), dan performa (`Lighthouse CI`).

| Fase / Area | Ringkasan yang Sudah Selesai di `main` | Bukti Utama (PR / Issue / Dokumen) |
| --- | --- | --- |
| **Gate G0 (Kode CI & Infra)** | Hardening `ci.yml` (`permissions`, cek drift `database.types.ts`, `supabase db advisors`, penjaga `test:db` non-prod), hardening konfigurasi `infra/supabase/` & `infra/app/`, skrip backup terenkripsi 3-2-1, `/api/health/ready`, build Docker ARM asli (`ubuntu-24.04-arm`). | Issue #12, #13; PR #20, #26 |
| **Phase 1 (MVP: Modul 1.0–1.9)** | Auth email & Google, multi-tenant wedding bersama (maks. 2 owner + kolaborator izin 10 modul), wizard onboarding `/app/baru`, dasbor utama, checklist & rundown, anggaran & pembayaran bertahap, vendor & perbandingan penawaran + lampiran privat, manajemen tamu + impor CSV/Excel di browser + sesi acara, undangan digital (5 template dasar) + RSVP per sesi + `wa.me` + PWA, check-in Hari H + mode kru PWA offline + gladi + dasbor realtime, rate limit Postgres, audit log, ekspor/hapus UU PDP, halaman `/privasi` & `/syarat`, desain antarmuka "Kertas & Daun". | PR #1, #3, #4, #6, #10; Issue #14–#19 |
| **Phase 2 (Pembeda: Modul 2.1–2.5)** | Wishlist kado (*gift registry*) anti-klaim ganda, 8 template adat Indonesia (berstatus draf menunggu reviu manusia), keuangan lanjutan (pembagian biaya per pihak berbasis basis poin, simulasi jumlah tamu berbasis RSVP, arus kas, tabungan nikah, rekap amplop & kado, laporan biaya bersih Excel/PDF), pemindai struk AI dengan konfirmasi wajib, pengingat email harian + cron terpadu, PDF rundown & daftar tamu, panduan kru, checklist kesiapan H-1, halaman `/status`. | Issue #21–#25 |
| **Phase 3 (Lengkap & Monetisasi: Modul 3.0–3.6)** | Audit keamanan pra-G3 (CSP, IP rate-limit tepercaya), fondasi storage & izin Phase 3 (M-19), billing & paywall (`orders`, `payment_events` idempoten, adapter Midtrans, `/harga`, `/pengaturan/paket`, saklar `paywall_enabled` default `false` + grandfathering beta), moodboard & ekstrak palet ke tema, seserahan & seragam, album bersama pasca-acara (persetujuan UU PDP, kompresi klien, uji beban 100 unggahan dari 1 IP venue) & ucapan terima kasih `wa.me`, editor blok undangan + gating template premium + tema/font kustom berpenjaga kontras, asisten AI kontekstual (halaman `/asisten` + panel geser) dengan persetujuan diff, laporan akhir PDF, serta tes `axe-core` E2E untuk album publik & halaman `/app` terautentikasi. | PR #35–#40, #42, #44, #46, #48, #50, #52; Issue #27–#34, #41, #43, #45, #47, #49, #51; `docs/runbooks/billing.md`, `album.md`, `ai-assistant.md`, `go-live-g3.md` |
| **Discovery Produk** | Analisis pernyataan masalah, peta perjalanan pengguna per peran, kriteria sukses & pengukuran, analisis kesenjangan (termasuk evaluasi 5 template PR #54), serta rencana validasi 6–8 wawancara. | [docs/product/problem.md](./product/problem.md), [journeys.md](./product/journeys.md), [success-criteria.md](./product/success-criteria.md), [gaps.md](./product/gaps.md), [research-plan.md](./product/research-plan.md) |
| **Audit Fitur & Pemantapan (Paket B, A, D)** | Perbaikan kode & P0 (PR #85), Crew Offline PWA, Hari H dashboard/PDF, Album QR table-tent A5 & moderasi massal (PR #86), paritas 6 template, Unduh QRIS, modal klaim `/kado`, Lightbox `/album` & penjaga `album.enabled`, OG cover image aman SSRF (PR #87), pusat notifikasi in-app + cron pengingat per zona waktu & assignee, `CommandPalette` (`⌘K`), serta peningkatan `/undangan/kirim` dan `/terima-kasih` formal sopan (PR #88). | PR #85, #86, #87, #88 |

> **Catatan kesenjangan antara status kode dan kesiapan nyata:** Meski kode Phase 1–3 sudah ter-merge ke `main`, produk **belum siap dibuka untuk pelanggan berbayar** karena (1) kualitas pengalaman undangan masih memiliki kesenjangan kritis (tercatat di [docs/product/gaps.md](./product/gaps.md)), dan (2) daftar gerbang operasional/bisnis di Bagian 3 di bawah masih menunggu tindakan pemilik.

---

## 2. Apa yang Masih Ada di Branch (Belum Di-merge)

- **`feat/paket-c-workspace-crud-completeness` (Paket C — tanpa migrasi DB):** Kelengkapan CRUD & error nyata pada keuangan lanjutan/amplop-kado/pembayaran/laporan multi-halaman, seserahan/seragam + rekap & CSV penjahit, editor kuota tamu, checklist 1-tap/filter, rundown reorder/shift/konflik/PDF, hitungan tamu per sesi di `/acara`, pencarian/tautan kontak/matriks sampingan vendor, hitungan grup tamu & contoh CSV impor, serta caption/rename/salin `#HEX` moodboard.

PR #54, #56, #57, #58, dan #84–#88 sudah ter-merge ke `main`. Branch `claude/*` lama dapat dibersihkan di GitHub.

---

## 3. Apa yang Menunggu Pemilik (Daftar Aksi & Keputusan Manusia)

Seluruh butir berikut **tidak dapat diselesaikan oleh agen AI** karena menyangkut akun produksi, legal, keputusan bisnis, atau verifikasi perangkat nyata. Merujuk [docs/runbooks/go-live-g3.md](./runbooks/go-live-g3.md), [docs/plan/07-quality-cicd-and-golive.md](./plan/07-quality-cicd-and-golive.md), dan Issue #11:

| # | Area | Tindakan / Keputusan yang Ditunggu dari Pemilik | Gerbang |
| --- | --- | --- | --- |
| 1 | **Audit live VPS OCI & staging (Issue #11)** | Jalankan audit langsung pada VPS OCI Free Tier (verifikasi shape Ampere A1 Flex, firewall, staging, backup terenkripsi 3-2-1, dan 1 kali uji pulih/*restore drill*). Catat hasilnya di catatan privat, bukan di repo publik. | Wajib G0 |
| 2 | **Domain produksi & Resend** | Siapkan domain produksi, atur DNS (SPF/DKIM/DMARC), dan aktifkan akun Resend (`RESEND_API_KEY`, `EMAIL_FROM`, serta SMTP GoTrue) sebelum pendaftaran publik dibuka (`DISABLE_SIGNUP=false`). | Wajib G1 & G3 |
| 3 | **Gladi G1 (uji penuh 1 pernikahan)** | Jalankan satu simulasi pernikahan utuh dari onboarding, publikasi undangan, RSVP di ponsel nyata, sampai check-in kru dengan mode gladi & sinyal lemah untuk memastikan keandalan Hari H. | Wajib G1 |
| 4 | **Penilaian desain PR #54 & validasi wawancara** | Nilai visual kelima template di PR #54 dan jalankan 6–8 wawancara singkat sesuai [docs/product/research-plan.md](./product/research-plan.md) sebelum memutuskan arah akhir template dan harga. | Wajib pra-G3 |
| 5 | **Midtrans (KYC & uji sandbox)** | Daftar akun Midtrans Individu (KTP + NPWP pribadi, sesuai D-035), isi `PAYMENT_PROVIDER=midtrans` & `MIDTRANS_SERVER_KEY` sandbox di server, arahkan webhook ke `https://<domain>/api/webhooks/payment`, dan loloskan uji skenario (sukses, kedaluwarsa, webhook ganda, urutan terbalik) sebelum memakai kunci produksi. | Wajib G3 |
| 6 | **Harga paket, add-on, & pembagian template premium** | Konfirmasi harga final paket `paid` (placeholder seed saat ini Rp149.000; baseline rencana Rp149.000–Rp199.000), harga `addon_catalog` (placeholder: storage 1 GB Rp29.000, 250 foto Rp19.000, 100 ribu token AI Rp25.000), apakah perlu menambah add-on kuota tamu/sesi, serta konfirmasi pembagian 4 template premium (`daun-botani`, `senja-terakota`, `adat-anggun`, `sinema-hangat`) vs 2 gratis (total 6). | Wajib G3 |
| 7 | **Legal (`/syarat` & `/privasi`)** | Tentukan kebijakan pengembalian dana (*refund*) dan pajak (dengan peninjauan hukum) lalu tulis di `/syarat`. Perbarui `/privasi` agar mencakup persetujuan UU PDP foto album bersama serta penggunaan data oleh Asisten AI (saat ini baru menyebut Pemindai Struk). | Wajib G3 |
| 8 | **`ANTHROPIC_API_KEY`** | Sediakan kunci API Anthropic di env server produksi. Tanpa kunci ini, Pemindai Struk dan Asisten AI memakai penyedia palsu deterministik dan tidak boleh dijual sebagai fitur berbayar. | Wajib G3 |
| 9 | **Cloudflare R2 (penyimpanan album & backup)** | Putuskan apakah penyimpanan foto album tetap memakai Supabase Storage (`wedding-files`) atau dipindahkan ke Cloudflare R2 sesuai rencana G3 dan D-033 (karena R2 bebas biaya egress dan direncanakan untuk beban foto tamu). | Wajib G3 |
| 10 | **Cloudflare Turnstile** | Buat kunci `TURNSTILE_SECRET_KEY` dan `NEXT_PUBLIC_TURNSTILE_SITE_KEY` untuk melindungi unggah album tamu publik (saat ini kosong = verifikasi dilewati, hanya rate limit) serta alur auth per D-034. | Disarankan keras G3 |
| 11 | **Reviewer manusia konten adat** | Tugaskan narasumber untuk meninjau 8 template adat (Jawa, Sunda, Minang, Batak, Bugis, Betawi, Bali, nasional) agar statusnya dapat dinaikkan dari `draft` ke `reviewed` (D-023, DG-13). | Wajib G2/komersial |
| 0 | **Migrasi produksi** | Per 20 Desember 2026 semua 29 migrasi sudah terpasang di produksi (terbaru `20261221000100_add_sinema_hangat_template.sql`, setelah backup `mireva-backup.service` sukses). Deploy tidak menjalankan migrasi (lihat `infra/app/README.md`), jadi setiap PR yang menambah migrasi harus diterapkan manual sebelum merge. Langkah rinci: `docs/runbooks/prod-migrations.md`. | Selesai |
| 12 | **Verifikasi Sentry di produksi** | Pastikan `NEXT_PUBLIC_SENTRY_DSN` aktif di produksi dan verifikasi ulang bahwa PII serta prompt/respons AI tidak ikut terkirim. | Disarankan G1/G3 |

---

## 4. Keputusan yang Sudah Diambil (Ringkasan Terkunci)

Seluruh Decision Gate P0–P2 (`DG-01` hingga `DG-18` di [docs/PLAN.md](./PLAN.md)) dan ADR `D-001` hingga `D-042` di [docs/DECISIONS.md](./DECISIONS.md) telah dikunci. Keputusan yang paling memengaruhi arah produk dan operasi saat ini:

- **Nama & merek terpusat (`D-001`, `DG-03`):** Nama produk `"Mireva"` hanya ditulis di `src/config/brand.ts`; domain produksi disimpan privat di variabel lingkungan.
- **Keamanan & privasi (`D-003`–`D-006`, `D-026`, `D-027`):** RLS aktif di semua tabel; peran `anon` tidak punya hak apa pun; akses tamu dan kru hanya lewat Route Handler ber-rate-limit; `invite_token` dipisah dari `qr_token`.
- **Anti-konflik Hari H (`D-007`, `D-008`, `D-015`):** Mode kru berbasis PWA + IndexedDB dengan antrean lokal idempoten (`client_op_id`), sinkron delta, dan index unik parsial ("yang pertama diterima menang").
- **Uang & batas pembayaran (`D-010`, `D-022`, `D-030`):** Nominal Rupiah selalu integer (`bigint`); Mireva **tidak pernah** menampung atau menyalurkan dana amplop/kado tamu.
- **Performa & etika undangan (`D-013`, `D-014`, `DG-10`):** Undangan berupa daftar blok sejak Fase 1, dirender di server agar Lighthouse mobile ≥ 85 di HP murah/3G, dan musik latar **tidak pernah diputar otomatis (*autoplay*)**.
- **AI aman & terkendali (`D-020`, `D-021`):** Kunci API hanya di server; AI membaca konteks dengan sesi RLS pengguna dan hanya menulis perubahan setelah pengguna menyetujui perbandingan sebelum/sesudah (*diff*).
- **Konten adat jujur (`D-023`):** Seluruh isi adat dan berkas administrasi wajib ditandai sebagai draf sampai direviu manusia.
- **Infrastruktur & pembayaran usaha perorangan (`D-031`–`D-035`, `DG-01`–`DG-07`):** Aplikasi (`output: "standalone"`, Docker ARM) dan Supabase self-hosted berjalan di VPS OCI; Cloudflare Free + R2 untuk edge/Turnstile/media/backup terenkripsi; Resend terpadu untuk email; Midtrans (akun Individu KTP + NPWP) untuk billing; pernikahan yang dibuat saat beta mendapat *grandfathering* gratis seumur hidup pernikahan tersebut.
- **Pemicu migrasi hosting (`DG-18`):** Pertimbangkan migrasi ke Supabase Pro bila mencapai ≥ 30–50 pernikahan berbayar/bulan, ukuran database > 10 GB, atau tuntutan SLA Hari H lebih ketat.

---

## 5. Langkah Berikutnya (Urutan yang Disarankan)

1. **Jalankan validasi produk singkat (1–2 minggu):** laksanakan 6–8 wawancara pasangan & tamu serta uji 6 template (termasuk `sinema-hangat`) sesuai [docs/product/research-plan.md](./product/research-plan.md).
2. **Tutup kesenjangan pengalaman undangan yang tersisa ([docs/product/gaps.md](./product/gaps.md)):** Open Graph `/u/[slug]` (#61), unggah foto langsung ke `invitation-media` (Paket 3), dan template ke-6 `sinema-hangat` (#80) sudah selesai. Sisa utama adalah mengganti sintesis musik dengan rekaman akustik bebas royalti serta verifikasi perangkat nyata (webview WhatsApp/Instagram).
3. **Selesaikan gerbang operasional G0 & G1 oleh pemilik:** tutup Issue #11 (audit OCI + staging + uji pulih backup), aktifkan domain produksi + Resend, dan jalankan gladi penuh 1 pernikahan uji.
4. **Siapkan gerbang komersial G3 (jangan nyalakan paywall sebelumnya):** selesaikan pendaftaran & uji sandbox Midtrans, tetapkan harga final dan pembagian template premium, perbarui `/syarat` & `/privasi`, isi `ANTHROPIC_API_KEY` + Turnstile, dan putuskan migrasi penyimpanan album ke R2.
5. **Luncurkan beta bertahap sebelum skala:** ikuti pola di [docs/runbooks/go-live-g3.md](./runbooks/go-live-g3.md) — **1 pernikahan nyata diawasi → 5 → 20**, ukur metrik di [docs/product/success-criteria.md](./product/success-criteria.md) (rasio buka, waktu RSVP, konversi, NPS), baru evaluasi kesiapan masuk ke **Phase 4** atas persetujuan pemilik.

---

## 6. Telaah Discovery (Desember 2026)

Dokumen discovery di `docs/product/` ditelaah ulang oleh lima peran (strategi produk, riset UX, desainer undangan, tamu WhatsApp/mobile, reviewer adversarial). Ringkasannya ada di [docs/product/review-2026-12.md](./product/review-2026-12.md). Hal yang mengubah cara membaca status:

- **Belum ada data pengguna primer.** Semua persona, emosi, kutipan, dan target di `docs/product/` adalah asumsi sampai wawancara selesai.
- **Konversi dan pemicu upgrade tidak bisa diukur selama beta** karena `paywall_enabled=false`; beta hanya mengukur niat bayar lewat wawancara. Pada beta 5 sampai 20 pernikahan, laporkan hitungan absolut, bukan persentase.
- **Keputusan terbuka untuk pemilik:** wedge produk (undangan, atau perencanaan dan keuangan), harga dan benchmark pesaing yang harus diverifikasi, kanal akuisisi dan unit economics, nama dan klaim template `adat-anggun`.
- **Open Graph, penanganan foto, dan demo template di beranda** diusulkan naik ke P0 (lihat `docs/product/gaps.md` Bagian 4).

## 7. Keputusan Wedge Produk (13 Desember 2026)

Pemilik memutuskan **fokus perencanaan pernikahan, undangan sebagai fitur pendukung** ([D-036](./DECISIONS.md), implikasi di [docs/product/wedge-perencanaan.md](./product/wedge-perencanaan.md)). Ini hipotesis kerja sampai wawancara. Dampaknya:

- **PR #54 (template):** rekomendasi tetap layak merge setelah pemilik menilai arah visual; tidak lagi menjadi pintu masuk penjualan, dan pekerjaan tambahan template turun prioritas.
- **Premium dan harga:** alasan bayar utama diduga fitur perencanaan lanjutan, bukan template; harga Rp149.000 sampai Rp199.000 harus dibandingkan dengan nilai bundel, bukan harga undangan, dan diuji lewat wawancara. Keputusan harga tetap milik pemilik.
- **Langkah berikutnya (pembaruan):** gladi G1 dan wawancara fokus perencanaan (`research-plan.md` bagian 7) lebih dulu, lalu P1 di `gaps.md` bagian 5.
- **Telaah #56:** sudah di-merge.

## 8. Catatan Kemajuan (Log Sesi)

Diperbarui setiap PR. Format: tanggal, PR, hasil, butir pemilik.

| Tanggal | PR | Hasil | Butir pemilik |
| --- | --- | --- | --- |
| 13 Des 2026 | #54, #56 | Redesign template dan dokumen wedge ter-merge; deploy produksi sukses | Migrasi produksi (butir 0) |
| 13 Des 2026 | #57 | P0 instrumentasi: tabel `planning_activity` (hitungan harian per wedding dan area, tanpa data pribadi) dan `rpc_planning_activation_report` (service_role). Definisi aktif di `success-criteria.md` bagian 6.1 | Migrasi `20261204000200` di produksi |
| 13 Des 2026 | #58 | Perbaikan CI: kegagalan hapus folder sementara Lighthouse tidak lagi menggagalkan e2e | - |
| 13 Des 2026 | #60 | P1: item anggaran per orang berbasis RSVP memakai total tamu hadir nyata (anggaran, dasbor, form item). Tanpa migrasi | - |
| 13 Des 2026 | #61 | P1: metadata Open Graph dan gambar pratinjau `/u/[slug]` (nama mempelai dan tanggal saja, noindex tetap). Butuh `NEXT_PUBLIC_SITE_URL` terisi saat build agar URL absolut | Pastikan variabel itu terisi di CI/produksi |
| 13 Des 2026 | #61 | Open Graph ter-merge | - |
| 13 Des 2026 | (insiden) | 504 di domain aplikasi disebabkan aturan ingress OCI yang hilang, bukan deploy; sudah dipulihkan pemilik | - |
| 14 Des 2026 | (PR fallback webview) | Penyalinan rekening jatuh ke `execCommand` bila `navigator.clipboard` tidak ada; lightbox memakai atribut `open` bila `<dialog>.showModal` tidak ada; musik memakai `webkitAudioContext` bila perlu (`src/invitation/shared/compat.ts`, 11 tes unit). Tanpa perubahan gaya | **Uji di HP nyata**: webview Instagram dan WhatsApp (salin rekening, buka galeri, musik) |
| 14 Des 2026 | (PR UX tautan tamu) | Tamu tanpa tautan personal atau dengan tautan tidak sah melihat pesan "minta tautan personal ke pengundang" (bukan RSVP grup; desain itu tetap keputusan pemilik). Kartu RSVP memuat "Tautan ini khusus untuk [nama]"; QR tampil setelah tamu mengonfirmasi namanya; tombol Unduh QR dengan petunjuk tangkap layar. Tanpa perubahan gaya atau tata letak | Uji di HP nyata |
| 14 Des 2026 | (PR lazy-load qrcode) | Pustaka `qrcode` dimuat dinamis saat QR dibutuhkan (JS halaman cover turun 768503 ke 744789 byte). Tes e2e baru `page-budget.spec.ts` membatasi JS cover di 800000 byte (tak terkompresi). Tanpa perubahan gaya | - |
| 16 Des 2026 | (PR halaman kirim) | P1 #8: halaman `/undangan/kirim` punya pencarian nama atau nomor HP (abaikan aksen dan huruf besar), filter (belum dikirimi, sudah dibuka belum RSVP, tanpa nomor HP), dan progres kirim (`src/features/invitation/send-filter.ts`, 9 tes). Logika dan struktur saja, gaya mengikuti komponen yang ada | - |
| 16 Des 2026 | (PR esensial tamu) | P1 #7: undangan publik punya tautan Tambah ke Kalender per sesi (Google Kalender dan berkas `.ics` lewat `/u/[slug]/kalender?sesi=`), tautan wishlist kado (membawa `?to=`) dan album. Disisipkan lewat slot tamu yang sama di semua template, tanpa gaya baru (`src/invitation/guest-essentials.tsx`, `shared/calendar.ts`, 5 tes unit, 1 tes e2e). Catatan: tautan wishlist dan album selalu tampil; bila pasangan belum mengisi, halaman tujuan menampilkan keadaan kosongnya | Lihat apakah wishlist/album kosong perlu disembunyikan (keputusan produk) |
| 16 Des 2026 | (PR coba template) | P1 #6: halaman pratinjau menerima `?template=<key>` untuk mencoba template apa pun (termasuk premium terkunci) dengan nama, foto, dan acara pasangan, tanpa menyimpan apa pun (`src/invitation/templates/preview.ts`, 3 tes). Banner percobaan menawarkan "Pilih di editor" atau "Buka dengan paket berbayar" (ke `/pengaturan/paket`); tiap kartu template di editor punya tautan "Coba lihat". Pratinjau berdampingan di satu layar belum ada (menunggu redesign editor) | - |
| 17 Des 2026 | (PR Sprint 1 gaya baru) | D-037: token pink, judul Plus Jakarta Sans, tombol pil, kartu 24px, bilah bawah melayang, ikon dan warna PWA baru. Token `green*` jadi `nav*`. Tes kontras `tests/unit/design-tokens.test.ts`. Tanpa migrasi | - |
| 17 Des 2026 | (PR Sprint 2 beranda bento) | D-037 lanjutan: beranda memakai petak bento (budget, pembayaran, hitung mundur, tugas, tamu) dengan ikon stiker, tombol Tambah budget dan Tambah tamu, serta teks santai di namespace `dashboard`. Tata letak petak diuji (`bento-layout.test.ts`). Teks santai di sisa aplikasi belum diubah karena tes e2e bergantung pada kata yang ada. Tanpa migrasi | - |
| 20 Des 2026 | (PR Sprint 3 kategori dan ikon) | D-037 lanjutan: kategori anggaran punya ikon (kolom `budget_categories.icon`, daftar 45 ikon di `src/features/budget/icons.ts`), form Tambah budget memakai 20 preset dengan usulan item, dan wizard wedding baru bisa mencentang kategori awal (porsi yang tidak dipilih dibagi ulang). Migrasi `20261220000100_budget_category_icon.sql` sudah diterapkan di produksi sebelum merge, bersama 14 migrasi lain yang tertinggal (produksi sebelumnya berhenti di `20261201000700`). Kolom ikon di `budget_items` sengaja tidak dibuat (belum ada tampilan yang memakainya) | - |
| 20 Des 2026 | (PR bahasa santai) | D-038: "Anda" menjadi "kamu" di semua layar pasangan (teks hukum dan halaman tamu tetap formal), "Terikat" menjadi "Komitmen", dan beberapa kalimat auth serta galat dibuat santai. Dijaga `tests/unit/copy-tone.test.ts`. Tanpa migrasi | - |
| 20 Des 2026 | (PR halaman depan) | D-039: halaman `/` didesain ulang (hero dengan kartu contoh miring dan stiker melayang, pita modul, bento fitur, langkah bernomor stiker, penutup panel gelap) dengan animasi CSS yang mati bila gerak dikurangi. Dijaga `tests/unit/landing.test.ts`. Pemeriksaan axe halaman depan memakai gerak dikurangi. Tanpa migrasi | - |
| 20 Des 2026 | #75, #76 | D-040: halaman `/` di-revamp ke arah editorial "Meja Rencana" (`.lp-editorial` terpisah dari `:root` D-037), perbaikan `COPY --from=build /app/public ./public` di `Dockerfile` + `unoptimized` pada WebP lokal (`hero-meja.webp`, `undangan-buket.webp`), serta parallax & scroll reveals ringan dengan fallback `scroll-motion.tsx`. Dijaga `landing.test.ts` dan `infra-hardening.test.ts`. Tanpa migrasi | - |
| 20 Des 2026 | #77 | Penyelarasan pintu publik ke `.lp-editorial`: `EditorialHeader`/`EditorialFooter`/`EditorialPageShell` + `MobileNav` dipakai oleh `/`, `/harga`, `/privasi`, `/syarat`, `/status`; `AuthShell` ikut selaras (`/masuk`, `/daftar`, `/lupa-sandi`, `/atur-sandi`, `/gabung/[token]`); tambah `src/app/opengraph-image.tsx` (1200×630) serta `metadataBase`, `openGraph`, dan `twitter` di `src/app/layout.tsx`. Dijaga `public-funnel.test.ts`. Tanpa migrasi | - |
| 20 Des 2026 | #78 | Peningkatan editorial & interaktivitas `/`: `DateHook` (`date-hook-logic.ts` UTC murni + `date-hook.tsx` dengan `todayIso` klien) menampilkan `H-xxx` & 3 prioritas tahap sebelum `/daftar?lanjut=%2Fapp%2Fbaru`; tabel ringkas `#perbandingan` (alat terpisah vs satu meja); tween numerik `useTweenedNumber` pada `ConnectedSimulator`; penanda seksi aktif `IntersectionObserver` di `EditorialHeader`; serta 5 bingkai berbeda pada `TemplateShowcase` (`frameVariant`). Dijaga `landing-paket2.test.ts`. Tanpa migrasi | Tinjau `learning_proposal.md` (`/learn`) & keputusan adopsi visual untuk `/app` |
| 20 Des 2026 | (PR Paket 3) | Penutupan gap editor undangan tanpa migrasi: unggah foto langsung ke bucket `invitation-media` (RLS `invitation:edit`, kompresi WebP/JPEG klien + PNG tajam untuk QRIS, cadangan URL manual); tautan upgrade pada template premium terkunci; multi-rekening (hingga 5); input `story.title`, `schedule.intro`, `envelope.note`; pratinjau sampul `?cover=1` di `/undangan/pratinjau` tanpa `<main>` bersarang; serta peningkatan sintesis musik opt-in ke akor polifonik hangat berfilter rendah (`music-arrangements.ts`). Dijaga `invitation-media.test.ts`. Tanpa migrasi | Pilih rekaman audio akustik berlisensi bebas royalti (MP3/OGG) bila ingin mengganti sintesis bawaan |
| 20 Des 2026 | #80 (`sinema-hangat`) | D-041: tambah template premium ke-6 **`sinema-hangat`** (malam sinematik hangat, sampul tiket kaca buram, tab sesi interaktif + salin alamat 1 ketuk, deteksi kutipan Arab RTL otomatis `Amiri` tanpa preload paksa, override RSVP gelap + QR bergaris putus, serta tombol musik kontras AA), **plus** penyelarasan `GuestEssentials` berbasis CSS variable di seluruh 6 template. Ditambah `GLOSSARY.md`, migrasi `20261221000100_add_sinema_hangat_template.sql`, pgTAP `300_invitation_premium_guard.test.sql`, dan `sinema-hangat.test.ts`. | Migrasi `20261221000100` sudah diterapkan di produksi sebelum merge |
| 23 Des 2026 | #81 | D-042: sistem desain terpadu **Plum, Cream & Lime** (`#FCF8F2` / `#2E0B22` / `#E4F56B`), `Instrument Serif` global, logo bunga melati 8-kelopak (`BrandMark`, `icon.svg`), ornamen botani SVG, aset WebP editorial (`hero-pasangan.webp`, `studio-padang.webp`), shell navigasi atas 5 menu (`TopNav`, `SubNav`, `CommandPalette` `⌘K`, `AccountMenu`, `BottomNav` plum/lime), serta redesign 5 layar utama (`/`, `/dasbor`, `/anggaran` + `BudgetDonut` + `GuestSimulator`, `/undangan` `StudioWorkspace`, `/crew/[token]/*`). Tanpa migrasi | Tinjau & merge sebelum poles layar sekunder Tahap 2 |
| 23 Des 2026 | #82 | Penyelarasan penuh seluruh halaman publik & auth ke **Plum, Cream & Lime (D-042)**: `WorkspacePreview` disamakan dengan skenario hero (`Nadia & Raka · H-84 · Rp240 jt`), seluruh seksi bawah `/` (`ConnectedSimulator`, `TemplateShowcase` + `sinema-hangat` ke-6, `#cara-kerja`, `#perbandingan`, `#keuangan`, `#hari-h`, `#harga`, `FaqList`, `DateHook`), serta `/harga`, `/privasi`, `/syarat`, `/status`, `AuthShell` (split desktop + foto), `MobileNav`, dan `opengraph-image.tsx`. Tanpa migrasi | - |
| 23 Des 2026 | #83 | Perbaikan framing hero mobile (`< md`) pada `/` ke tata letak split vertikal (`h-[16.5rem]` foto atas `object-[95%_18%]` memudar ke panel plum solid) agar kedua mempelai tampil bersih tanpa bertabrakan dengan teks/melati. Desktop tetap penuh. Tanpa migrasi | - |
| 23 Des 2026 | #84 | Penyelarasan menyeluruh Tahap 2 ke **Plum, Cream & Lime (D-042)**: Batch 2A (primitif bersama, `tamu`, `vendor`, `checklist`, `rundown`, `acara`, `hari-h`), Batch 2B (`anggaran/*`, `undangan/kirim` + `pratinjau`, `moodboard`, `seserahan`, `seragam`, `adat`, `album`, `kado`, `terima-kasih`, `asisten`, `pengaturan/*`, `/app/baru`), Batch 2C (pewarisan tema undangan tervalidasi AA `guestPageThemeVars` pada `/u/[slug]/kado` & `/album`, serta tinggi baris seragam `TemplateShowcase`), dan 5 perbaikan visual pasca-pratinjau (`buttonVariants`, panah ganda, kuota `NaN`, legend `/app/baru`, jarak FAB asisten). Tanpa migrasi | - |
| 23 Des 2026 | #85 | Pembersihan kode & perbaikan bug P0 tanpa migrasi: cron pengingat (`auth.admin.getUserById`, multi co-owner, kecualikan `skipped`), rate limit + timeout + model env AI struk/asisten + `formNoValidate` buang usulan, reset Turnstile & tutup bitmap album + blokir re-approve foto ditolak, escape `;` `.ics` RFC 5545, izin kolaborator `registry`, KPI Hari H tanpa cap 200 & dedupe RSVP, resolusi PIC member di PDF rundown & label PDF tamu, `per_pax` laporan akhir, sanitasi galat + batas 8 KB klaim kado, isolasi CSS `.iv-*` & scroll cover 4/6 template, sinkronisasi Studio, unit RSVP dasbor, input `AuthForm` & `?lanjut=` di `/gabung/[token]`, CTA `/harga`, penomoran `/privasi` & `/syarat`, catatan `nusantara`, poles `error`/`not-found`/`global-error`/panduan kru, serta hapus 9 berkas mati & token lama. Tanpa migrasi | - |
| 24 Des 2026 | #86 | Operasional Hari H & Kru anti-macet + Album QR Table-Tent cetak & moderasi massal tanpa migrasi: sinkronisasi delta check-in `voidedCheckins` + progres per sesi + peringatan tamu tak diundang sesi aktif (`sync.ts`), perbaikan argumen `guests` stale + penanganan `401` cabut sesi tanpa kehilangan antrean + tombol keluar/ganti perangkat + tautan panduan kru + scan kontinu berjeda 2 dtk + umpan balik beep/getar + kartu konfirmasi VIP/pax/catatan + input label amplop walk-in & override pax/amplop di mode cari; tombol salin & bagikan WA tautan/PIN kru + status terkunci/`lastSeen` per zona waktu; filter sesi/cari nama, badge VIP, & check-in manual pemilik (RLS `checkins_insert`) di dasbor Hari H; perbaikan tanggal zona waktu di `/hari-h/kesiapan`; aksen royal plum D-042 + grup/sesi/catatan pada PDF Daftar Tamu; PDF QR Table-Tent A5 (`/album/cetak-qr`), `AlbumShareCard`, CTA `/pengaturan/paket`, moderasi massal pending (`moderatePhotosBatch`), blokir re-approve server-side, dan tombol unduh foto disetujui. Tanpa migrasi | - |
| 24 Des 2026 | (PR Paket A) | Pengalaman tamu & paritas 6 template (poin 1–2, tanpa migrasi): `QuoteLines` + `Amiri` RTL tanpa preload paksa, `CopyAddressButton`, sembunyikan jadwal kosong, `customHeroHeadline` anti-duplikat nama, thumbnail foto sampul di cover gate, tombol **Unduh QRIS** di `GiftToggle`, persistensi `sessionStorage` status cover terbuka (`InvitationGate`), filter sesi kalender & `.ics` per tamu bertoken (`?to=` ikut diteruskan ke `/album`), refresh buku tamu otomatis & kartu PNG QR check-in berlabel nama; dialog modal klaim + panel rekening/QRIS salin/unduh + prefill nama di `/u/[slug]/kado` (hanya bila blok `envelope` terlihat); `LightboxGroup` + caption pengunggah & guard `album.enabled` di `/u/[slug]/album`; serta `opengraph-image.tsx` berpalet template aktif dengan foto sampul HTTPS aman anti-SSRF (`fetchSafeOgCoverDataUrl`). Tanpa migrasi | Tinjau & merge; pilih opsi Grup WA & lanjut Paket D |

Sisa P0 milik pemilik: gladi G1 dan wawancara fokus perencanaan. P1 dikerjakan berurutan sesuai `docs/product/gaps.md` bagian 5; kemajuannya dicatat di tabel di atas.

### Sisa P1 dan langkah berikutnya (per 13 Desember 2026)

Selesai: tautan RSVP ke anggaran (#60), Open Graph (#61), instrumentasi (#57). Belum dikerjakan, dengan alasan:

1. **Tamu tanpa tautan personal (grup keluarga besar):** butuh keputusan pemilik soal desain keamanan. Usul: tautan grup opsional dengan input nama, kuota terbatas, dan rate limit selaras D-005/D-006. Risiko: spam RSVP dan token yang diteruskan. Tunggu hasil wawancara (`research-plan.md` bagian 7) sebelum membangun.
2. **Fallback webview WhatsApp/Instagram:** perlu uji perangkat nyata; tidak bisa diverifikasi dari lingkungan agen.
3. **Onboarding nilai pertama:** wizard sudah membuat rencana, anggaran, dan checklist dari template umum. Perbaikan lanjutan (templat checklist per adat saat onboarding) bergantung reviu konten adat oleh manusia (butir pemilik 11, D-023).
4. **Butir milik pemilik yang menghalangi:** gladi G1, wawancara fokus perencanaan.

Phase 4 tetap belum dimulai.

