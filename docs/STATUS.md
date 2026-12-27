# Status Proyek dan Dokumen Serah Terima (Handoff): Mireva

**Tanggal pembaruan:** 27 Desember 2026  
**Branch utama:** `main` (lihat `git log` untuk commit terbaru; hash tidak dicatat di sini karena cepat basi)

Dokumen ini adalah titik masuk bagi pemilik produk, insinyur, dan sesi AI berikutnya. Bacalah Bagian 1 dan 2 dulu: dua menit cukup untuk tahu posisi sekarang, apa yang menunggu pemilik, dan apa langkah berikutnya. Riwayat kemajuan per PR ada di [CHANGELOG.md](./CHANGELOG.md).

---

## 1. Posisi Saat Ini

- **Kode:** Gate G0, Phase 1, Phase 2, Phase 3, redesign D-042, Paket A sampai E (PR #86 sampai #90), PR #91, perbaikan audit #93 sampai #101, perbaikan pra-beta #103 sampai #110, serta gelombang penguatan pasca-beta **#112 sampai #130** (kecuali #128 yang masih terbuka; lihat Bagian 2) — mencakup penguatan infra & Turnstile (#112–#113), draf `/privasi` (#114), keterbacaan tema/pesan WA/penjaga simpan undangan (#115–#117), mode crew & kamera/QR (#118–#119), pembacaan berhalaman (#120), penyelarasan uang/pembayaran (#121), dampak hapus & impor tamu (#122), UX daftar & lompat RSVP (#123), jejak audit pengaturan (#124), keandalan galat baca/unggah (#125), dasbor Hari H & cetak tamu (#126), tata letak ponsel & `AmountInput` (#127), pemangkasan bundel & `loading.tsx` (#129), serta aturan cache privat & pembersihan saat keluar (#130) — sudah ter-merge ke `main`. Semua butir P1 di [docs/product/gaps.md](./product/gaps.md) bagian 5 sudah dikerjakan. Rincian per PR ada di [CHANGELOG.md](./CHANGELOG.md).
- **Produksi:** 31 migrasi terpasang, terbaru `20261225000100_storage_read_scope_and_audit_fk.sql` (dipasang 25 Desember 2026 setelah backup; migrasi sebelumnya `20261224000100` dipasang 24 Desember 2026). Deploy tidak menjalankan migrasi, jadi setiap PR yang menambah migrasi harus diterapkan manual sebelum merge; langkahnya di [docs/runbooks/prod-migrations.md](./runbooks/prod-migrations.md).
- **Batasan yang diketahui:** (1) Bila pengiriman email ringkasan pengingat gagal, ringkasan hari itu tidak dikirim ulang pada hari yang sama; percobaan ulang hanya sampai 3 kali dalam satu proses. Mengulang lintas hari butuh kolom percobaan di database. (2) Saat tanggal wedding berubah, jadwal acara dan tenggat checklist tidak bergeser otomatis; pengguna hanya mendapat peringatan dan tautan untuk memeriksanya.
- **Email dan pendaftaran:** Resend dan SMTP aktif sejak 21 Desember 2026 dengan pengirim di domain utama. Pendaftaran terbuka (`DISABLE_SIGNUP=false`). Pendaftaran dengan konfirmasi email, masuk, lupa sandi, dan ganti sandi sudah diuji.
- **Template:** 6 template, 4 premium (`daun-botani`, `senja-terakota`, `adat-anggun`, `sinema-hangat`) dan 2 gratis (`kertas-klasik`, `minimalis-modern`). Saklar `paywall_enabled` masih `false` (beta, pernikahan yang dibuat saat beta mendapat grandfathering).
- **Keputusan 24 Desember 2026:** Mode Grup WA tidak dibuat. Undangan tetap memakai tautan personal `?to=` agar daftar hadir akurat.
- **Belum siap untuk pelanggan berbayar.** Penyebabnya bukan kode, melainkan gerbang operasional dan bisnis di Bagian 3 serta belum adanya data pengguna nyata (Bagian 5).
- **Phase 4** (Wedding Organizer, referral, admin panel, layar sapa, offline penuh) **belum dimulai** dan tidak boleh dimulai sebelum validasi produk, gladi G1, dan gerbang komersial G3 tuntas.

## 2. Apa yang Sudah Jadi di `main`

Seluruh modul punya pengujian unit (Vitest), basis data dan RLS (pgTAP), E2E dan aksesibilitas (Playwright dan axe-core), dan performa (Lighthouse CI).

| Fase / Area | Ringkasan | Bukti Utama |
| --- | --- | --- |
| **Gate G0 (Kode CI & Infra)** | Hardening `ci.yml` (`permissions`, cek drift `database.types.ts`, `supabase db advisors`, penjaga `test:db` non-prod), hardening konfigurasi `infra/supabase/` & `infra/app/`, skrip backup terenkripsi 3-2-1, `/api/health/ready`, build Docker ARM asli (`ubuntu-24.04-arm`). | Issue #12, #13; PR #20, #26 |
| **Phase 1 (MVP: Modul 1.0–1.9)** | Auth email & Google, multi-tenant wedding bersama (maks. 2 owner + kolaborator izin 10 modul), wizard onboarding `/app/baru`, dasbor utama, checklist & rundown, anggaran & pembayaran bertahap, vendor & perbandingan penawaran + lampiran privat, manajemen tamu + impor CSV/Excel di browser + sesi acara, undangan digital (5 template dasar) + RSVP per sesi + `wa.me` + PWA, check-in Hari H + mode kru PWA offline + gladi + dasbor realtime, rate limit Postgres, audit log, ekspor/hapus UU PDP, halaman `/privasi` & `/syarat`, desain antarmuka "Kertas & Daun". | PR #1, #3, #4, #6, #10; Issue #14–#19 |
| **Phase 2 (Pembeda: Modul 2.1–2.5)** | Wishlist kado (*gift registry*) anti-klaim ganda, 8 template adat Indonesia (berstatus draf menunggu reviu manusia), keuangan lanjutan (pembagian biaya per pihak berbasis basis poin, simulasi jumlah tamu berbasis RSVP, arus kas, tabungan nikah, rekap amplop & kado, laporan biaya bersih Excel/PDF), pemindai struk AI dengan konfirmasi wajib, pengingat email harian + cron terpadu, PDF rundown & daftar tamu, panduan kru, checklist kesiapan H-1, halaman `/status`. | Issue #21–#25 |
| **Phase 3 (Lengkap & Monetisasi: Modul 3.0–3.6)** | Audit keamanan pra-G3 (CSP, IP rate-limit tepercaya), fondasi storage & izin Phase 3 (M-19), billing & paywall (`orders`, `payment_events` idempoten, adapter Midtrans, `/harga`, `/pengaturan/paket`, saklar `paywall_enabled` default `false` + grandfathering beta), moodboard & ekstrak palet ke tema, seserahan & seragam, album bersama pasca-acara (persetujuan UU PDP, kompresi klien, uji beban 100 unggahan dari 1 IP venue) & ucapan terima kasih `wa.me`, editor blok undangan + gating template premium + tema/font kustom berpenjaga kontras, asisten AI kontekstual (halaman `/asisten` + panel geser) dengan persetujuan diff, laporan akhir PDF, serta tes `axe-core` E2E untuk album publik & halaman `/app` terautentikasi. | PR #35–#40, #42, #44, #46, #48, #50, #52; Issue #27–#34, #41, #43, #45, #47, #49, #51; `docs/runbooks/billing.md`, `album.md`, `ai-assistant.md`, `go-live-g3.md` |
| **Discovery Produk** | Analisis pernyataan masalah, peta perjalanan pengguna per peran, kriteria sukses & pengukuran, analisis kesenjangan (termasuk evaluasi 5 template PR #54), serta rencana validasi 6–8 wawancara. | [docs/product/problem.md](./product/problem.md), [journeys.md](./product/journeys.md), [success-criteria.md](./product/success-criteria.md), [gaps.md](./product/gaps.md), [research-plan.md](./product/research-plan.md) |
| **Audit Fitur & Pemantapan (Paket B, A, D, C, E)** | Perbaikan kode & P0 (PR #85), Crew Offline PWA, Hari H dashboard/PDF, Album QR table-tent A5 & moderasi massal (PR #86), paritas 6 template, Unduh QRIS, modal klaim `/kado`, Lightbox `/album` & penjaga `album.enabled`, OG cover image aman SSRF (PR #87), pusat notifikasi in-app + cron pengingat per zona waktu & assignee, `CommandPalette` (`⌘K`), `/undangan/kirim` & `/terima-kasih` formal sopan (PR #88), CRUD penuh keuangan/seserahan/seragam/amplop/kuota tamu/checklist/rundown/vendor/grup & impor tamu/moodboard (PR #89), serta Studio `"Warna"` AA/sticky bar/HEIC/pembersihan orphan, `/` `?tanggal=` & `/contoh/[template]`, add-on `/harga`, live `/status`, polesan Auth, meter kuota & perbandingan `/pengaturan/paket`, guard mode demo AI, dan `/asisten` UX (PR #90). | PR #85 sampai #90 |
| **Musik, unggah audio, dan pembatalan pesanan (PR #91)** | Katalog musik bebas royalti dan pemutar `<audio>` (MP3, M4A, OGG) dengan cadangan sintesis Web Audio, pemutar tidak pernah autoplay; unggah audio sendiri sampai 5 MB ke `invitation-media` dengan pernyataan izin atau hak pakai wajib (dicek klien dan server, MIME dinormalisasi sebelum unggah); `rpc_cancel_pending_order` dan tombol Batalkan di `/pengaturan/paket`; hardening ACL `private.*` (cabut `EXECUTE` dari `public`, `anon`, `authenticated` pada 4 fungsi trigger dan default privileges). Migrasi `20261224000100` sudah terpasang di produksi. | PR #91 |
| **Penguatan Pasca-Beta (PR #93–#130)** | Reliabilitas mode crew, penjaga reset formulir, penghapusan permanen aman, rate limit & izin anggota, RSVP & saringan belum menjawab, AI disembunyikan tanpa kunci, peringatan ganti tanggal, ketahanan jaringan putus, readiness DB, ringkasan email pengingat, hardening infra/Turnstile, draf `/privasi`, keterbacaan tema/pesan WA/simpan undangan, pembacaan berhalaman, penyelarasan keuangan, dampak hapus/impor tamu, audit pengaturan, galat baca/unggah andal, tata letak ponsel & `AmountInput`, bundel ringan & `loading.tsx`, serta cache privat & pembersihan saat keluar. | PR #93 sampai #130 (kecuali #128) |

Branch yang masih terbuka:
- **PR #128 (`claude/a11y-1799080000`, aksesibilitas formulir):** regresi merge sebelumnya sudah diperbaiki pada commit `a5d5ad6` (input `notes`, 3 `<Label>`, `AmountInput`, dan `onChangeCapture` sudah dipulihkan). Tinggal tunggu CI selesai lalu merge.
- **`feat/post-130-polish-and-docs`:** menghapus permintaan `HEAD /audio/<key>.mp3` (404 di konsol sebelum MP3 ditambahkan) lewat pengecekan berkas sisi server (`catalog-audio.server.ts`) dan menyinkronkan `STATUS.md`/`CHANGELOG.md` sampai PR #130.

---

## 3. Apa yang Menunggu Pemilik

Butir berikut tidak dapat diselesaikan agen AI karena menyangkut akun produksi, legal, keputusan bisnis, atau uji perangkat nyata. Rujukan: [docs/runbooks/go-live-g3.md](./runbooks/go-live-g3.md), [docs/plan/07-quality-cicd-and-golive.md](./plan/07-quality-cicd-and-golive.md), dan Issue #11. Urutannya menurut gerbang.

| # | Area | Tindakan atau keputusan yang ditunggu | Gerbang |
| --- | --- | --- | --- |
| 1 | **Audit live VPS OCI dan staging (Issue #11)** | Audit langsung VPS OCI Free Tier (shape Ampere A1 Flex, firewall, staging, backup terenkripsi 3-2-1, dan satu kali uji pulih). Catat hasilnya di catatan privat, bukan di repo publik. | Wajib G0 |
| 2 | **Gladi G1 (uji penuh 1 pernikahan)** | Satu simulasi pernikahan utuh: onboarding, publikasi undangan, RSVP di ponsel nyata, sampai check-in kru dengan mode gladi dan sinyal lemah. Sertakan uji di webview Instagram dan WhatsApp (salin rekening, buka galeri, putar musik, unggah audio, tombol kalender). | Wajib G1 |
| 3 | **Wawancara dan penilaian desain** | 6 sampai 8 wawancara singkat sesuai [docs/product/research-plan.md](./product/research-plan.md) dan penilaian visual 6 template sebelum memutuskan arah akhir template dan harga. | Wajib pra-G3 |
| 4 | **Domain produk (opsional) dan DNS email** | Resend sudah aktif. Sisa: putuskan apakah produk memakai domain khusus, dan bila ya, atur DNS (SPF, DKIM, DMARC) serta ganti `EMAIL_FROM`. | Disarankan G3 |
| 5 | **Midtrans (KYC dan uji sandbox)** | Daftar akun Midtrans Individu (KTP dan NPWP pribadi, sesuai D-035), isi `PAYMENT_PROVIDER=midtrans` dan `MIDTRANS_SERVER_KEY` sandbox di server, arahkan webhook ke `/api/webhooks/payment` di domain aplikasi, dan loloskan uji sukses, kedaluwarsa, webhook ganda, dan urutan terbalik sebelum kunci produksi. | Wajib G3 |
| 6 | **Harga paket, add-on, dan template premium** | Konfirmasi harga final paket `paid` (placeholder seed Rp149.000; baseline rencana Rp149.000 sampai Rp199.000), harga `addon_catalog` (placeholder: storage 1 GB Rp29.000, 250 foto Rp19.000, 100 ribu token AI Rp25.000), perlu tidaknya add-on kuota tamu atau sesi, dan pembagian 4 template premium vs 2 gratis. | Wajib G3 |
| 7 | **Legal (`/syarat` dan `/privasi`)** | Tentukan kebijakan refund dan pajak (dengan peninjauan hukum) lalu tulis di `/syarat`. Perbarui `/privasi` untuk persetujuan UU PDP foto album bersama, penggunaan data oleh Asisten AI (saat ini baru Pemindai Struk), dan unggah audio dengan pernyataan hak pakai. Putuskan juga kontak bantuan yang dicantumkan di halaman tersebut. | Wajib G3 |
| 8 | **`ANTHROPIC_API_KEY`** | Sediakan kunci di env server produksi. Tanpa kunci, Pemindai Struk dan Asisten AI disembunyikan dan route AI membalas 503 (PR #100). | Wajib G3 |
| 9 | **Cloudflare R2** | Putuskan apakah foto album tetap di Supabase Storage (`wedding-files`) atau pindah ke R2 (D-033; R2 bebas biaya egress). | Wajib G3 |
| 10 | **Cloudflare Turnstile** | Buat `TURNSTILE_SECRET_KEY` dan `NEXT_PUBLIC_TURNSTILE_SITE_KEY` untuk unggah album tamu publik dan alur auth (D-034). Kosong berarti verifikasi dilewati, hanya rate limit. | Disarankan keras G3 |
| 11 | **Reviewer manusia konten adat** | Tugaskan narasumber untuk meninjau 8 template adat (Jawa, Sunda, Minang, Batak, Bugis, Betawi, Bali, nasional) agar statusnya naik dari `draft` ke `reviewed` (D-023, DG-13). | Wajib G2 dan komersial |
| 12 | **Sentry di produksi** | Pastikan `NEXT_PUBLIC_SENTRY_DSN` aktif dan verifikasi ulang bahwa PII serta prompt dan respons AI tidak ikut terkirim. | Disarankan G1 dan G3 |
| 13 | **Sisa operasional sebelum beta** | Pasang pemantau dari luar untuk `/api/health/ready` (kini mendeteksi database mati), sesuaikan batas permintaan di server depan, dan pastikan pembaruan sertifikat otomatis berjalan dan terpantau. Butir lain sebelum beta sudah ada di butir 2 (gladi di HP asli), 7 (privasi dan kontak bantuan), dan 10 (Turnstile). | Disarankan G1 dan G3 |
| 14 | **Keputusan produk kecil** | Tautan wishlist dan album di undangan selalu tampil; bila pasangan belum mengisi, tamu melihat halaman kosong. Putuskan apakah tautan disembunyikan saat kosong. | Opsional |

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

- **Wedge produk (D-036, 13 Desember 2026):** fokus perencanaan pernikahan, undangan sebagai fitur pendukung. Ini hipotesis kerja sampai wawancara selesai ([docs/product/wedge-perencanaan.md](./product/wedge-perencanaan.md)). Harga dan alasan bayar diuji lewat wawancara; keputusan harga tetap milik pemilik.
- **Mode Grup WA tidak dibuat (24 Desember 2026):** tamu tanpa tautan personal diminta meminta tautan ke pengundang.

---

## 5. Langkah Berikutnya (Urutan yang Disarankan)

1. **Validasi produk (1 sampai 2 minggu):** jalankan 6 sampai 8 wawancara pasangan dan tamu serta uji 6 template sesuai [docs/product/research-plan.md](./product/research-plan.md). Sampai selesai, semua persona, kutipan, dan target di `docs/product/` adalah asumsi.
2. **Gladi G1 dan uji perangkat nyata (pemilik):** Bagian 3 butir 1 dan 2. Fallback webview dan unggah audio hanya bisa diverifikasi di HP nyata.
3. **Gerbang komersial G3 (pemilik, jangan nyalakan paywall sebelumnya):** butir 5 sampai 10 di Bagian 3.
4. **Beta bertahap:** ikuti [docs/runbooks/go-live-g3.md](./runbooks/go-live-g3.md): 1 pernikahan nyata diawasi, lalu 5, lalu 20. Ukur metrik di [docs/product/success-criteria.md](./product/success-criteria.md). Pada 5 sampai 20 pernikahan, laporkan hitungan absolut, bukan persentase, dan ingat bahwa konversi tidak bisa diukur selama `paywall_enabled=false`.
5. **Evaluasi Phase 4** hanya setelah bukti traksi dan atas persetujuan pemilik.
6. **Onboarding nilai pertama:** perbaikan lanjutan (templat checklist per adat saat onboarding) bergantung pada reviu konten adat oleh manusia (butir 11, D-023).

## 6. Rujukan

- Telaah discovery lima peran: [docs/product/review-2026-12.md](./product/review-2026-12.md).
- Kesenjangan produk dan prioritas: [docs/product/gaps.md](./product/gaps.md).
- Riwayat kemajuan per PR: [CHANGELOG.md](./CHANGELOG.md). Tambahkan satu baris di sana setiap PR ter-merge, dan perbarui STATUS ini hanya bila posisi, butir pemilik, atau langkah berikutnya berubah.
