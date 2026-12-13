# Kriteria Sukses dan Rencana Pengukuran — Mireva

Dokumen ini menetapkan ukuran keberhasilan yang jelas dan dapat diverifikasi untuk setiap perjalanan pengguna di [journeys.md](./journeys.md), beserta cara mengukurnya di dalam aplikasi Mireva.

> **Kejujuran data:** Saat dokumen ini ditulis, Mireva **belum memiliki pustaka analitik produk** (seperti pelacak klik/alur layar) maupun mekanisme survei NPS di dalam aplikasi. Oleh karena itu, setiap metrik di bawah dibedakan secara tegas antara:
>
> - **Sudah terukur dari basis data (Postgres):** dapat langsung dihitung dengan kueri SQL dari tabel operasional yang sudah ada.
> - **Perlu instrumentasi ringan baru:** membutuhkan penambahan tabel peristiwa kecil atau survei sederhana di aplikasi dengan tetap menjaga prinsip minimisasi data UU PDP (tanpa pelacak pihak ketiga yang invasif dan tanpa menyimpan data pribadi berlebihan).
>
> Seluruh angka target awal di bawah — kecuali ambang performa Lighthouse mobile ≥ 85 yang sudah tertulis di [docs/BRIEF.md](../BRIEF.md) — adalah **target asumsi awal (hipotesis)** yang wajib dikalibrasi ulang setelah fase beta 1 → 5 → 20 pernikahan nyata.

---

> **Koreksi telaah (Desember 2026):** semua target di dokumen ini adalah **asumsi tanpa baseline**. Sebelum dipakai mengambil keputusan, setiap metrik harus punya pemilik, sumber data, ambang keputusan, dan ukuran sampel minimum, seperti diringkas di Bagian 5. Lihat [review-2026-12.md](./review-2026-12.md).

## 1. Ringkasan Metrik Bintang Utara (*North Star*)

Untuk fase validasi hingga peluncuran komersial (Gate G1–G3), satu ukuran utama yang membuktikan bahwa undangan Mireva benar-benar dipercaya dan dipakai secara nyata adalah:

> **Jumlah pernikahan aktif yang berhasil menerbitkan undangan, mengirimkannya ke minimal 20 tamu, dan menerima minimal 10 balasan RSVP nyata.**

Alasan pemilihan metrik ini: metrik ini tidak bisa "dipalsukan" oleh pendaftaran akun iseng. Pasangan hanya mau mengirim undangan ke puluhan tamu jika mereka benar-benar percaya pada tampilan dan fungsinya, dan tamu hanya membalas RSVP jika pengalaman membuka tautan di WhatsApp berjalan mulus.

---

## 2. Kriteria Sukses per Perjalanan

### 2.1 Perjalanan Pasangan (Owner): Pembuatan, Penyebaran, dan Monetisasi

| Metrik | Definisi Sederhana | Target Awal (Asumsi) | Status Pengukuran di Aplikasi | Cara Mengukur di Mireva |
| --- | --- | --- | --- | --- |
| **Tingkat kelulusan *onboarding*** | Persentase akun baru yang menyelesaikan wizard `/app/baru` hingga memiliki 1 baris `weddings`. | ≥ 75% (asumsi) | **Sudah terukur (SQL)** | Bandingkan jumlah baris baru di `profiles` dengan jumlah `weddings.created_by` unik dalam rentang waktu sama. |
| **Tingkat publikasi undangan** | Persentase wedding baru yang mengubah status undangan dari `draft` menjadi `published` dalam 14 hari sejak dibuat. | ≥ 60% (asumsi) | **Sudah terukur (SQL)** | Hitung proporsi `invitations.status = 'published'` dengan `published_at - weddings.created_at <= 14 hari`. |
| **Waktu dari daftar sampai undangan siap kirim** | Median waktu dari `weddings.created_at` hingga `invitations.published_at` (dan waktu sesi aktif di editor). | ≤ 30 menit untuk draf pertama siap pratinjau (asumsi) | **Sebagian terukur** | Selisih `invitations.published_at - weddings.created_at` sudah ada di SQL, tetapi jeda antar-hari tidak mencerminkan durasi kerja aktif; perlu catatan peristiwa ringan `invitation_editor_started` → `invitation_previewed` → `invitation_published`. |
| **Tingkat penyebaran aktif** | Persentase wedding yang sudah menerbitkan undangan dan menekan kirim ke minimal 20 tamu (`sent_at is not null`). | ≥ 70% dari undangan `published` (asumsi) | **Sudah terukur (SQL)** | Agregasi `count(guests.id) filter (where sent_at is not null) >= 20` per `wedding_id`. Catatan keterbatasan: `sent_at` mencatat klik tombol `wa.me`, bukan konfirmasi pengiriman WhatsApp (D-009). |
| **Konversi ke paket berbayar (*Free → Paid*)** | Persentase wedding berpaket `free` (setelah paywall aktif) yang melunasi pembelian paket `paid` di tabel `orders`. | ≥ 15%–25% dari wedding yang menerbitkan undangan (asumsi) | **Sudah terukur (SQL)** | Proporsi `orders` dengan `kind = 'plan'`, `plan_key = 'paid'`, `status = 'paid'` dibagi total wedding berpaket awal `free` yang menerbitkan undangan. |
| **Pemicu upgrade dominan** | Titik mana yang paling sering mengantar pengguna ke halaman checkout (template premium, hapus watermark, kuota > 100 tamu, check-in QR, atau album). | Teridentifikasi 1–2 pemicu teratas (> 60% kontribusi) | **Perlu instrumentasi ringan** | Tambahkan parameter sumber masuk (misalnya `?src=template_premium`, `?src=watermark`, `?src=guest_limit`) saat mengarahkan ke `/pengaturan/paket` dan simpan di kolom metadata pesanan atau tabel peristiwa produk anonim. |
| **NPS (*Net Promoter Score*) pasangan** | Skor kesediaan merekomendasikan Mireva kepada teman/keluarga (skala 0–10; NPS = % skor 9–10 dikurangi % skor 0–6). | ≥ +40 pada beta 20 pernikahan (asumsi) | **Belum ada — perlu dibuat** | Tampilkan kartu survei 1 pertanyaan + 1 kolom alasan singkat di dasbor pada dua momen opsional: (a) 7 hari setelah undangan dikirim ke ≥ 20 tamu, dan (b) H+3 setelah tanggal acara selesai. Simpan di tabel `wedding_feedback` (per wedding, opsional, bisa ditutup). |

### 2.2 Perjalanan Tamu: Menerima di WhatsApp hingga RSVP

| Metrik | Definisi Sederhana | Target Awal (Asumsi) | Status Pengukuran di Aplikasi | Cara Mengukur di Mireva |
| --- | --- | --- | --- | --- |
| **Persentase undangan dibuka (*Open Rate*)** | Proporsi tamu berstatus `opened_at is not null` dibagi tamu yang ditandai terkirim (`sent_at is not null`). | ≥ 75% untuk tautan personal (asumsi) | **Sudah terukur (SQL), ada catatan teknis** | Hitung dari tabel `guests`: `count(opened_at) / count(sent_at)`. **Catatan penting:** saat ini `POST /api/public/opened` dipanggil segera saat komponen RSVP dimuat (`src/invitation/rsvp-client.tsx`), *sebelum* tamu menekan tombol "Buka Undangan" pada cover di PR #54. Untuk membedakan "halaman termuat" vs "cover benar-benar dibuka", perlu membedakan sinyal buka cover atau menunda pemanggilan `opened` hingga cover dibuka (sambil menjaga akurasi untuk browser tanpa JS). |
| **Rasio buka cover (*Cover Open Rate*)** | Proporsi sesi tamu yang menekan "Buka Undangan" atau "Buka tanpa musik" dibandingkan total kunjungan halaman undangan. | ≥ 85% (asumsi) | **Belum ada — perlu instrumentasi ringan** | Catat counter agregat per undangan/template (tanpa identitas pribadi tamu) saat tombol `GateOpenButton` ditekan, sekaligus membedakan pilihan "dengan musik" vs "tanpa musik" untuk mengukur apakah musik disukai atau dihindari. |
| **Tingkat pengisian RSVP (*RSVP Completion Rate*)** | Proporsi tamu yang mengirim RSVP (`rsvps`) dibagi tamu yang membuka undangan (`opened_at is not null`). | ≥ 50% (asumsi) | **Sudah terukur (SQL)** | Gabungkan `guests` (yang memiliki `opened_at is not null`) dengan `distinct rsvps.guest_id`. |
| **Waktu isi RSVP tamu** | Median durasi dari saat tamu membuka halaman/cover undangan hingga respons `POST /api/public/rsvp` berhasil (status 200). | ≤ 60 detik (asumsi) | **Sebagian terukur / perlu penyempurnaan** | Secara kasar sudah bisa dihitung dari selisih `rsvps.responded_at - guests.opened_at` untuk tamu yang langsung mengisi di kunjungan pertama. Namun jika tamu membuka undangan hari Senin dan baru mengisi RSVP hari Rabu, selisih basis data menjadi 2 hari. Untuk mengukur kecepatan alur formulir secara akurat, ukur durasi di sisi klien (detik dari interaksi pertama pada formulir RSVP hingga kirim sukses, dibatasi maksimal 600 detik agar tidak bias oleh tab menganggur) dan kirim sebagai angka agregat tanpa data pribadi. |
| **Tingkat pengiriman ucapan doa** | Proporsi tamu yang mengisi kolom ucapan (`guest_messages`) di antara tamu yang mengisi RSVP. | ≥ 60% dari pengisi RSVP (asumsi) | **Sudah terukur (SQL)** | Bandingkan `count(distinct guest_messages.guest_id)` dengan `count(distinct rsvps.guest_id)`. |
| **Kecepatan & kualitas halaman undangan di ponsel** | Skor performa Lighthouse mobile, aksesibilitas tanpa pelanggaran serius (`axe-core`), dan tanpa geser horizontal di lebar layar 390px. | Lighthouse mobile ≥ 85 (target resmi `docs/BRIEF.md`); axe kritis/serius = 0 | **Sudah terukur otomatis (CI)** | Sudah berjalan di CI job `e2e` (`pnpm test:quality` + `lighthouserc.json` + Playwright axe). Di produksi perlu ditambah pemantauan nyata (waktu muat halaman di jaringan 3G/4G Indonesia via Web Vitals agregat). |

### 2.3 Perjalanan Panitia dan Crew Hari H (Keandalan Operasional)

| Metrik | Definisi Sederhana | Target Awal (Asumsi) | Status Pengukuran di Aplikasi | Cara Mengukur di Mireva |
| --- | --- | --- | --- | --- |
| **Kesiapan gladi H-1** | Persentase pernikahan berfitur check-in yang sudah membuat minimal 1 akses kru sebelum Hari H dan pernah membuka mode gladi. | ≥ 90% wedding aktif check-in (asumsi) | **Sebagian terukur** | Pembuatan `crew_access` dan `crew_devices` sudah tercatat di SQL; pembukaan mode gladi (`/crew/[token]/gladi`) saat ini sepenuhnya lokal sehingga belum tercatat — dapat ditambah satu penanda opsional "gladi selesai" pada checklist kesiapan H-1 (`/hari-h/kesiapan`). |
| **Tingkat sukses check-in tanpa insiden duplikat** | Persentase check-in yang selesai tanpa pembatalan (`voided_at is null`) dan tanpa konflik data ganda. | ≥ 99% (asumsi) | **Sudah terukur (SQL)** | Tabel `checkins` menyimpan `method` (`qr`, `manual`, `walk_in`), `checked_in_at`, `received_at`, dan `voided_at`. Jeda sinkronisasi offline juga langsung terlihat dari `received_at - checked_in_at`. |
| **Rasio check-in lewat QR dibanding manual** | Persentase tamu yang check-in dengan pindai QR (`method = 'qr'`) dibanding cari nama manual (`method = 'manual'`). | ≥ 60% dari tamu yang RSVP hadir (asumsi) | **Sudah terukur (SQL)** | Langsung dihitung dari kolom `checkins.method`. Jika angka ini rendah, itu sinyal tamu kesulitan menemukan kembali QR saat tiba di lokasi. |

---

## 3. Batas Pengukuran yang Patuh UU PDP

Sesuai prinsip privasi di [docs/BRIEF.md](../BRIEF.md) dan kebijakan sub-prosesor di `/privasi`:

1. **Utamakan data operasional yang sudah ada di Postgres:** sebagian besar metrik kunci (publikasi, kirim, buka, RSVP, ucapan, check-in, dan pembayaran) sudah tersedia di database sendiri tanpa perlu mengirim data tamu ke pihak ketiga.
2. **Jangan memasang pelacak iklan atau rekaman layar (*session replay*) pada `/u/[slug]`:** halaman tamu harus tetap ringan untuk jaringan 3G/HP murah (D-014) dan bebas dari pengumpulan data pribadi yang tidak relevan.
3. **Gunakan tabel peristiwa produk internal yang anonim bila menambah instrumentasi:** cukup catat peristiwa tingkat agregat (`wedding_id` opsional untuk alur owner; hanya `template_key`, `event_name`, `duration_sec`, `created_at` untuk alur tamu) tanpa menyimpan nama, nomor telepon, atau alamat IP mentah tamu.

---

## 4. Ringkasan Kesenjangan Pengukuran Saat Ini

Sebelum peluncuran komersial (Gate G3) dan uji beta 5–20 pernikahan, hanya tiga tambahan pengukuran ringan yang benar-benar diperlukan agar keputusan produk berbasis bukti:

1. **Penanda sumber klik upgrade** ke `/pengaturan/paket` (untuk membuktikan pemicu bayar utama: template premium, watermark, kuota tamu, atau check-in).
2. **Durasi pengisian RSVP & rasio buka cover/pilihan musik** secara agregat (untuk memvalidasi apakah cover dan musik membantu atau malah menghambat tamu).
3. **Kartu survei NPS + 1 pertanyaan terbuka** untuk pasangan setelah menyebar undangan dan setelah Hari H (untuk mengukur kepuasan nyata dan mendeteksi keluhan lebih dini).

---

## 5. Koreksi Hasil Telaah (Desember 2026)

### 5.1 Apa yang bisa diukur selama beta

Beta 1, 5, lalu 20 pernikahan berjalan dengan `paywall_enabled=false` dan plan `beta` (grandfathering). Karena itu:

- **Konversi free ke paid dan pemicu upgrade tidak bisa diukur selama beta.** Konversi baru terukur setelah paywall aktif. Selama beta, niat bayar hanya diukur lewat wawancara dan uji harga, bukan lewat data transaksi.
- Target konversi 15 sampai 25 persen, "pemicu dominan lebih dari 60 persen", dan NPS minimal +40 **tidak punya dasar** dan tidak bermakna secara statistik pada 5 sampai 20 pernikahan. Anggap sebagai **rentang kalibrasi**, bukan target. Selama beta, laporkan hitungan absolut dan cerita kualitatif, bukan persentase.
- Tidak ada penilaian statistik sebelum jumlah responden sedikitnya 50.

### 5.2 Kolom yang wajib ada pada setiap metrik

| Kolom | Isi yang diminta | Contoh |
| --- | --- | --- |
| Pemilik | Siapa yang membaca metrik dan bertindak | Pemilik produk |
| Sumber data | Tabel, event, atau survei | `rsvps.responded_at`, survei pasca-acara |
| Baseline | Nilai awal sebelum target | "Belum ada, ukur 5 pernikahan pertama" |
| Ambang keputusan | Apa yang diubah bila di bawah target | "Di bawah 60 persen publikasi: tinjau alur editor" |
| Ukuran sampel minimum | Batas sebelum angka dipercaya | "n minimal 20 pernikahan" |

### 5.3 Masalah instrumentasi yang sudah diketahui

| Metrik | Masalah | Perbaikan |
| --- | --- | --- |
| Open Rate (`opened_at`) | Terpicu saat halaman dimuat, bisa oleh prefetch atau webview yang dimuat ulang, sebelum tamu mengetuk "Buka Undangan" | Pindahkan pemicu ke interaksi cover (setelah PR #54 merge) atau ke `visibilitychange` visible |
| Waktu isi RSVP | `responded_at` dikurangi `opened_at` bisa berhari-hari, tidak mencerminkan waktu mengisi | Ukur di klien dari fokus pertama sampai sukses, batas 600 detik, kirim bersama payload RSVP |
| Waktu muat bermakna pertama | Tidak ada metrik sama sekali | Agregat `web-vitals` tanpa token, atau ukur di Lighthouse CI |
| Waktu pasangan menyelesaikan undangan | Event `invitation_editor_started` dan tabel `wedding_feedback` belum ada | Buat tiket dan skema di backlog |
| RSVP lewat chat | Tidak ada metrik tandingan, padahal sebagian RSVP terjadi di luar app | Tambah pertanyaan wajib di tindak lanjut pasangan: berapa RSVP masuk lewat chat |
| Tamu dari grup WhatsApp | Tanpa `?to=` valid tamu tidak bisa RSVP, tetapi dihitung di penyebut | Keluarkan dari penyebut, atau tampilkan pesan minta link personal |
| Penyebut pasangan | `profiles` dibandingkan `weddings.created_by` (bisa null, tidak 1:1) | Definisikan penyebut: wedding aktif yang dibuat sejak tanggal X |

---

## 6. Dampak Keputusan Wedge Perencanaan (D-036)

North Star pada Bagian 1 (undangan terbit, 20 tamu, 10 RSVP) mengukur undangan. Dengan wedge perencanaan, usulan North Star untuk fase validasi:

> **Jumlah pernikahan aktif yang, dalam 14 hari setelah dibuat, memiliki anggaran terisi, sedikitnya satu vendor tercatat, dan sedikitnya satu sesi acara dengan daftar tamu, lalu kembali membuka app pada minggu berikutnya.**

Status: **[Usulan, belum divalidasi]**. Angka ambang (14 hari, satu vendor) adalah asumsi dan harus dikalibrasi dari beta pertama; di bawah n=20 laporkan hitungan absolut. Metrik undangan pada bagian 2 tetap dipakai sebagai metrik pendukung.

| Metrik perencanaan (usulan) | Sumber data | Catatan |
| --- | --- | --- |
| Pernikahan dengan anggaran terisi | tabel anggaran | Baseline belum ada |
| Pernikahan dengan vendor tercatat | tabel vendor | Baseline belum ada |
| Pernikahan yang kembali membuka app minggu berikutnya | log aktivitas atau audit log | Terukur lewat `planning_activity` (bagian 6.1) |
| Pernikahan yang memakai RSVP untuk estimasi katering | simulasi tamu | Butuh event penggunaan |
| Pernikahan yang mencatat amplop Hari H | tabel amplop | Bergantung gladi G1 |

### 6.1 Definisi "aktif" dan sumber ukur (diimplementasikan)

- **Aktivitas** = pengguna login menambah atau mengubah satu baris pada area anggaran, vendor, checklist, tamu, sesi acara, atau rundown. Dihitung oleh trigger database ke tabel `planning_activity` (migrasi `20261204000200`): satu baris per wedding, hari (zona Asia/Jakarta), dan area, dengan kolom `touches` sebagai hitungan.
- **Hari aktif** = hari dengan sedikitnya satu baris aktivitas. Membuka halaman tanpa mengubah data tidak dihitung; ini disengaja, karena mencatat setiap kunjungan membutuhkan pelacakan perilaku yang lebih luas dan persetujuan eksplisit.
- **Kembali pada minggu berikutnya** = ada hari aktif pada hari ke-7 sampai ke-28 sejak wedding dibuat.
- **Aktivasi** = dalam 14 hari sejak wedding dibuat: ada item anggaran, ada vendor, dan ada sesi acara dengan daftar tamu.
- **Patuh UU PDP (minimisasi data)**: tabel hanya menyimpan `wedding_id`, hari, area, dan hitungan. Tidak ada ID pengguna, nama, isi, perangkat, atau IP. Aksi sistem (cron, seed) tidak dihitung. Tidak ada akses baca atau tulis bagi pengguna biasa (RLS tanpa kebijakan); hanya `service_role`.
- **Cara membaca**: pemilik produk memanggil `rpc_planning_activation_report(p_since date)` lewat `service_role` (atau SQL editor) dan mendapat satu baris per wedding aktif: `activated`, `active_days`, `returned_next_week`, dan tiga milestone. Tidak ada UI; panel admin termasuk Phase 4 dan belum dimulai.
- **Keterbatasan**: wedding yang dibuat sebelum migrasi tidak punya riwayat aktivitas, jadi `returned_next_week` hanya bermakna untuk wedding baru. Hitungan 14 hari memakai `created_at` baris, bukan jam kerja aktif.

Pemilik dan ambang keputusan tiap metrik mengikuti kolom di bagian 5.2. Metrik pembayaran tetap tidak terukur selama beta (bagian 5.1).
