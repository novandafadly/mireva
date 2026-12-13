# Analisis Kesenjangan (Gap Analysis) — Mireva

Dokumen ini memetakan seluruh fitur dan pilihan desain Mireva yang sudah ada di branch `main` maupun di draf PR #54 (`claude/template-prototype-1797089518`, redesign 5 template undangan) terhadap momen-momen perjalanan pengguna di [journeys.md](./journeys.md).

Setiap titik ditandai secara tegas sebagai:

- **Kuat:** sudah berfungsi baik, kokoh secara arsitektur/keamanan, dan mendukung momen perjalanan pengguna.
- **Lemah:** sudah tersedia, tetapi pengalaman pengguna (UI/UX) masih kaku, terasa seperti demo/buatan AI, atau memiliki gesekan besar.
- **Belum ada:** belum tersedia di kode meski krusial pada momen penentu pengguna.

---

## 1. Evaluasi Khusus: Kondisi Template di `main` vs Redesign 5 Template di PR #54

Sebelum memetakan seluruh perjalanan, berikut evaluasi jujur terhadap perkembangan template undangan yang menjadi sumber keluhan utama pemilik produk.

| Aspek Template | Kondisi di `main` | Kondisi di Draf PR #54 | Penilaian |
| --- | --- | --- | --- |
| **Keragaman tata letak 5 template** | Kelima template (`kertas-klasik`, `daun-botani`, `senja-terakota`, `minimalis-modern`, `adat-anggun`) memakai satu renderer kartu bertumpuk identik (`src/invitation/invitation-view.tsx`) dan satu ornamen SVG yang sama. | Tiap template memiliki `view.tsx`, CSS, pasangan font Google, dan ornamen SVG orisinal sendiri (Kertas Klasik: Cormorant SC + Libre Caslon Text; Daun Botani: Cormorant Garamond + Jost; Senja Terakota: Fraunces + Figtree; Minimalis Modern: Bricolage Grotesque + Inter Tight; Adat Anggun: Marcellus + Lora). | **Jauh membaik, tetapi masih Lemah di verifikasi:** baru `daun-botani` yang memiliki tangkapan layar mobile (`docs/design/template-prototype/`); 4 template lainnya dibuat lewat subagent dan belum diverifikasi secara visual oleh manusia maupun diuji ke pengguna. |
| **Sampul pembuka (*cover*)** | Belum ada; undangan langsung terbuka ke tumpukan kartu. | Ada gerbang pembuka `InvitationGate` dengan nama tamu, pilihan "Buka Undangan" dan "Buka tanpa musik", isi terkunci (`inert`) sampai dibuka. | **Kuat** secara interaksi dan aksesibilitas, tetapi butuh uji suara musik (lihat baris di bawah). |
| **Musik latar** | Osilator gelombang sinus 8 nada Web Audio API (`src/invitation/music-player.tsx`). | Masih memakai osilator gelombang sinus 8 nada yang sama, hanya ditambah pemicu mulai dari tombol cover. | **Lemah (kritis):** bunyi sintetik langsung memberi kesan "demo/AI" tepat pada detik pertama cover dibuka. |
| **Hitung mundur, galeri, tanda kasih, buku tamu** | Tidak ada hitung mundur; galeri grid biasa tanpa zoom; rekening terpampang terbuka tanpa tombol salin; buku tamu tanpa paginasi dan tanpa statistik RSVP. | Hitung mundur nyata dari sesi pertama; galeri dengan lightbox `<dialog>` bawaan; tanda kasih disembunyikan di balik tombol dengan salin 1 ketuk; buku tamu berhalaman + statistik RSVP nyata (`rpc_public_rsvp_stats`); foto mempelai opsional. | **Kuat** secara fungsional dan privasi. |
| **Formulir RSVP & QR (`PublicGuestRsvpSlot`)** | Kartu generik standar Tailwind (`src/invitation/rsvp-client.tsx`). | Tidak ikut didesain ulang per template, dan di `src/app/u/[slug]/page.tsx` PR #54 masih diberi `getInvitationTemplate(templateKey)` tanpa `applyThemeOverride` (tema kustom pemilik tidak diterapkan ke kartu RSVP). | **Lemah:** visual undangan "patah" tepat pada bagian tindakan utama tamu. |
| **Kualitas teknis (Lighthouse & aksesibilitas)** | Lighthouse mobile ≥ 85, axe lulus. | Lighthouse mobile lokal 96 (Daun Botani), axe lulus, 23 tes E2E lulus, CI `check`/`database`/`e2e` hijau. | **Kuat** sebagai fondasi performa untuk HP murah/3G. |

---

## 2. Pemetaan Fitur & Desain ke Momen Perjalanan Pengguna

### 2.1 Perjalanan Pasangan (Owner)

| Momen Perjalanan | Fitur / Desain yang Ada | Status | Keterangan Bukti di Kode & Dampaknya |
| --- | --- | --- | --- |
| **1. Menemukan & menilai Mireva (`/`, `/harga`)** | Halaman depan (`src/app/page.tsx`) menampilkan kartu contoh dasbor & 3 langkah onboarding; `/harga` menampilkan perbandingan paket gratis vs berbayar. | **Lemah** | Halaman `/` tidak memamerkan satu pun galeri/demo template undangan, tidak menautkan `/harga`, dan contoh checklist di `/` justru menulis "Pilih desain undangan cetak". Halaman `/harga` belum menyebut Asisten AI pada daftar fitur berbayar. |
| **2. Daftar, onboarding, & undang pasangan** | Auth email/Google, wizard `/app/baru`, undangan pasangan/panitia lewat `/gabung/[token]` dengan izin 10 modul + RLS ketat (D-004, D-027). | **Kuat** | Alur awal rapi, aman, dan otomatis membuat checklist, rundown awal, serta kerangka anggaran. Catatan: pengiriman email otomatis menunggu Resend aktif; 8 template adat masih berstatus `draft` (D-023). |
| **3. Memilih template & melihat wujudnya** | 5 kartu tombol template di `InvitationEditorForm` (`src/features/invitation/owner-forms.tsx`), plus gating premium di server & UI. | **Lemah** | Kartu template hanya menampilkan warna latar, 1 titik aksen, dan deskripsi teks — tanpa gambar pratinjau. Template premium yang terkunci hanya `disabled` tanpa tombol coba pratinjau atau tautan upgrade ke `/pengaturan/paket`. |
| **3b. Mengisi foto sampul, mempelai, galeri, & QRIS** | Input teks `type="url"` (dan `<textarea>` satu URL per baris untuk galeri) di `owner-forms.tsx`. Bucket Storage `invitation-media` sudah ada di DB. | **Belum ada (unggah UI)** | **Gap terbesar bagi pasangan awam:** tidak ada tombol unggah gambar dari ponsel/komputer ke bucket `invitation-media`. Tanpa foto, template PR #54 hanya tampil dengan inisial dan terasa kosong. |
| **3c. Menyunting isi, urutan blok, & tema warna** | Editor urutan blok (tombol naik/turun ramah keyboard), sakelar visibilitas, form tema warna + font dengan penjaga kontras WCAG, serta ekstrak palet dari `/moodboard`. | **Kuat (parsial) / Lemah di UX** | Secara arsitektur solid (D-013, PR #39, PR #44), tetapi tidak ada *live preview* berdampingan (harus simpan lalu pindah halaman `/undangan/pratinjau`), formulir rekening hanya menyediakan 1 rekening walau skema mendukung 5 (`bankAccounts.max(5)`), dan beberapa bidang skema (`schedule.intro`, `envelope.note`, `story.title`) tidak punya kolom isian di UI. |
| **4. Pratinjau & publikasi** | Halaman `/undangan/pratinjau` dan pemilih status `draft` / `published`. | **Lemah** | Di PR #54, `pratinjau` melewati cover (`startOpen=true`), sehingga pasangan tidak dapat melihat dan menguji tampilan sampul pembuka ("Buka Undangan") maupun simulasi nama tamu seperti yang dilihat penerima. |
| **5. Mengimpor tamu & menyebar lewat WhatsApp** | Impor CSV/Excel diproses di browser dengan deteksi duplikat (D-017), pembagian grup/sesi/pihak/kuota pax, serta halaman `/undangan/kirim` dengan tombol `wa.me` dan salin tautan. | **Kuat di impor / Lemah di kirim** | Modul impor dan kuota tamu sudah sangat kuat. Namun halaman `/undangan/kirim` hanya berupa daftar datar tanpa kotak pencarian, tanpa filter status ("belum dikirim", "sudah dibuka belum RSVP"), tanpa filter grup/pihak, dan tanpa penanda progres pengiriman (misal "45 dari 200 terkirim"). |
| **5b. Membagikan undangan di grup WhatsApp keluarga** | Tautan umum `/u/[slug]` (tanpa `?to=`) menampilkan undangan tanpa nama tamu dan tanpa RSVP. | **Belum ada (alur grup)** | Kebiasaan di Indonesia sangat sering meneruskan 1 tautan ke grup WhatsApp keluarga besar/kantor. Saat ini belum ada pilihan aman bagi pasangan untuk mengaktifkan "RSVP terbuka" atau tautan khusus per grup (dengan kuota/moderasi) jika memang diinginkan. |
| **6. Memantau RSVP, keuangan, vendor, & asisten AI** | Dasbor utama, simulasi jumlah tamu berbasis RSVP aktual, pembagian biaya per pihak, pemindai struk AI, asisten AI (halaman & panel geser dengan persetujuan diff), wishlist kado, seserahan & seragam. | **Kuat** | Merupakan pembeda utama Mireva sesuai `docs/BRIEF.md`. Catatan: fitur AI masih memakai penyedia palsu sampai `ANTHROPIC_API_KEY` diisi, dan saat ini usulan tindakan Asisten AI baru mendukung penambahan tugas checklist. |
| **7. Hari H & pasca-acara** | Mode crew PWA offline + gladi + PDF daftar tamu + dasbor realtime + album bersama + terima kasih `wa.me` + laporan akhir PDF + ekspor/hapus UU PDP. | **Kuat** | Lengkap dari sisi kode. Perlu gladi lapangan G1 untuk memastikan kelancaran nyata di tangan panitia keluarga. |

### 2.2 Perjalanan Tamu

| Momen Perjalanan | Fitur / Desain yang Ada | Status | Keterangan Bukti di Kode & Dampaknya |
| --- | --- | --- | --- |
| **1. Pratinjau tautan di WhatsApp** | `generateMetadata` di `src/app/u/[slug]/page.tsx` hanya mengisi `title` dan `robots: noindex`. | **Belum ada** | Tidak ada tag Open Graph (`og:title`, `og:description`, `og:image`). Tautan yang dibagikan di WhatsApp muncul polos tanpa gambar sampul dan tanggal acara — merusak kesan pertama di detik ke-0. |
| **2. Membuka sampul (*cover*) & musik** | Di `main`: tidak ada cover. Di PR #54: `InvitationGate` + pilihan "Buka Undangan" / "Buka tanpa musik". Musik: gelombang sinus 8 nada. | **Lemah (karena musik)** | Pengalaman sampul di PR #54 sudah tepat dan menghormati D-014 (tanpa autoplay), tetapi audio sintetik harus diganti berkas audio instrumen sungguhan yang ringan (royalty-free MP3/OGG) atau dimatikan bawaan hingga audio asli tersedia. |
| **3. Membaca jadwal & menyimpannya** | Jadwal menampilkan nama sesi, tanggal, jam (WIB/WITA/WIT), nama venue, alamat, dan tautan Google Maps. | **Lemah (kurang kalender)** | Tombol "Tambahkan ke Kalender" (Google Calendar / berkas `.ics`) belum ada di `main` maupun PR #54, padahal diminta secara eksplisit di `docs/BRIEF.md` §7. |
| **4. Mengisi RSVP & menulis ucapan** | `PublicGuestRsvpSlot`: pilih hadir/tidak per sesi yang diundang, pilih pax sesuai kuota, tulis nama & ucapan, validasi batas waktu & kuota di server. | **Kuat di logika / Lemah di visual PR #54** | Logika server sangat baik (D-005, D-006, per-sesi). Namun secara visual di PR #54 tidak menyatu dengan 5 template dan mengabaikan tema kustom. |
| **5. Mengirim tanda kasih & melihat Wishlist Kado** | PR #54 menyembunyikan rekening di balik tombol + salin 1 ketuk; halaman `/u/[slug]/kado` sudah ada dengan anti-race claim. | **Kuat di amplop PR #54 / Belum ada tautan kado** | Tidak ada blok atau tautan dari halaman undangan `/u/[slug]` menuju `/u/[slug]/kado` (wishlist) maupun `/u/[slug]/album` (album foto). Tamu tidak tahu kedua fitur ini ada kecuali dikirimi tautan terpisah. |
| **6. Menyimpan QR untuk Hari H** | QR `qr_token` tampil langsung setelah tamu RSVP hadir. | **Lemah** | Tidak ada tombol "Simpan gambar QR" (unduh PNG) dan panduan singkat "Simpan atau tangkap layar QR ini untuk pintu masuk", sehingga tamu rawan kehilangan akses saat sinyal venue buruk. |
| **7. Pengukuran metrik tamu** | `POST /api/public/opened` dipanggil saat `PublicGuestRsvpSlot` dimuat; `rsvps.responded_at` tercatat. | **Lemah** | Di PR #54, `opened_at` terpicu saat halaman dimuat *sebelum* tamu mengetuk "Buka Undangan". Belum ada pengukuran waktu isi RSVP maupun rasio pilihan musik. |

### 2.3 Monetisasi & Operasional Komersial

| Momen / Area | Fitur / Desain yang Ada | Status | Keterangan Bukti di Kode & Dampaknya |
| --- | --- | --- | --- |
| **Paket, billing, & webhook Midtrans** | Tabel `plans`, `addon_catalog`, `orders`, `payment_events` idempoten, `paywall_enabled` default `false`, grandfathering beta. | **Kuat (secara kode)** | Fondasi pembayaran sangat rapi (`docs/runbooks/billing.md`). Namun `addon_catalog` saat ini hanya punya tambahan storage album, foto album, dan token AI — belum ada add-on tambahan kuota tamu dan tambahan sesi sebagaimana disebut di `docs/BRIEF.md` §11. |
| **Legal (`/privasi`, `/syarat`)** | Halaman `/privasi` dan `/syarat` sudah aktif (terakhir diperbarui 1 Desember 2026). | **Lemah (belum siap G3)** | `/privasi` baru mencantumkan Claude untuk "Pemindai Struk" (belum mencakup Asisten AI dan persetujuan UU PDP foto album bersama); `/syarat` belum memuat kebijakan refund dan pajak (`docs/runbooks/go-live-g3.md`). |

---

## 3. Prioritas Gap Berdasarkan Dampak dan Usaha

Urutan berikut disusun dari nilai tertinggi terhadap masalah inti (membuat undangan terasa premium, mudah dibuat, dan meyakinkan saat disebar di WhatsApp) dengan mempertimbangkan usaha pengerjaan.

> **Catatan aturan:** Daftar ini adalah masukan prioritas produk. Tidak ada pekerjaan kode yang boleh dimulai sebelum validasi singkat di [research-plan.md](./research-plan.md) dan keputusan pemilik selesai.

### P0 — Dampak Sangat Tinggi, Usaha Kecil–Menengah (Kandidat Pertama, Urutan Final Setelah Validasi)

1. **Verifikasi visual & penyelarasan akhir PR #54 (5 template + blok RSVP)**
   - *Dampak:* Sangat tinggi — menyelesaikan keluhan utama "terlalu AI" pada seluruh 5 template secara utuh, termasuk menyelaraskan tampilan `PublicGuestRsvpSlot` dengan gaya dan tema kustom tiap template serta mengambil tangkapan layar verifikasi untuk 4 template tersisa.
   - *Usaha:* Kecil–Menengah (fondasi PR #54 sudah ada dan CI hijau).
2. **Metadata Open Graph dinamis di `/u/[slug]` untuk pratinjau WhatsApp**
   - *Dampak:* Sangat tinggi — langsung meningkatkan kesan profesional dan tingkat klik (*open rate*) saat link dikirim di chat pribadi maupun grup keluarga WhatsApp.
   - *Usaha:* Kecil (menambah `openGraph` di `generateMetadata` memakai foto sampul/gambar cadangan yang bersih, nama mempelai, dan tanggal/kota acara).
3. **Ganti musik gelombang sinus dengan berkas audio instrumen sungguhan (royalty-free ringan)**
   - *Dampak:* Sangat tinggi — menghilangkan kesan "demo/buatan mesin" paling mencolok saat tamu membuka cover undangan.
   - *Usaha:* Kecil (menyiapkan 2–3 berkas audio instrumen pendek berlisensi bebas royalti dan mengganti osilator Web Audio dengan elemen `<audio>` bermuat malas).
4. **Unggah gambar langsung di Editor Undangan ke bucket `invitation-media`**
   - *Dampak:* Sangat tinggi — menghilangkan hambatan fatal yang membuat pasangan awam gagal memasukkan foto sampul, foto mempelai, galeri, dan QRIS.
   - *Usaha:* Menengah (bucket dan kebijakan RLS `invitation-media` sudah tersedia di database; tinggal menambah alur signed URL + tombol unggah + kompresi gambar di klien).

### P1 — Dampak Tinggi, Usaha Kecil–Menengah (Pendorong Konversi & Kelancaran Tamu)

5. **Pamerkan galeri/demo 5 template di halaman depan (`/`) + tautan ke `/harga`**
   - *Dampak:* Tinggi — calon pengguna langsung melihat bukti kualitas visual undangan sebelum mendaftar, dan halaman depan sesuai dengan nilai jual utama Mireva.
   - *Usaha:* Kecil–Menengah (menggunakan contoh undangan statis yang sudah ada di PR #54).
6. **Pratinjau visual template di editor + mode "coba lihat" untuk template premium terkunci + CTA upgrade**
   - *Dampak:* Tinggi — mendorong konversi `free → paid` karena pasangan dapat melihat nama & foto mereka sendiri di dalam template premium sebelum membayar, sekaligus memicu tombol "Buka dengan Paket Berbayar".
   - *Usaha:* Menengah.
7. **Esensial tamu di halaman undangan: Tambah ke Kalender, Simpan QR, dan tautan ke Wishlist (`/kado`) & Album (`/album`)**
   - *Dampak:* Tinggi — menutup celah antara spesifikasi `docs/BRIEF.md` dengan pengalaman tamu, meningkatkan penggunaan fitur pembeda (wishlist & album), dan memperlancar check-in Hari H.
   - *Usaha:* Kecil.
8. **Perbaikan halaman `/undangan/kirim`: pencarian, filter status/grup, dan progres kirim**
   - *Dampak:* Tinggi — memangkas kelelahan pasangan saat menyebarkan 100–500 undangan lewat WhatsApp dan memudahkan tindak lanjut tamu yang sudah membuka tetapi belum RSVP.
   - *Usaha:* Kecil.

### P2 — Dampak Menengah, Usaha Menengah (Setelah Validasi Wawancara)

9. **Dukungan multi-rekening di UI editor + kolom teks yang belum muncul (`schedule.intro`, `envelope.note`) + tombol "Uji Cover" di pratinjau**
   - *Dampak:* Menengah — pasangan bisa mencantumkan rekening mempelai pria & wanita sekaligus dan meninjau pengalaman cover seperti tamu asli.
   - *Usaha:* Kecil.
10. **Solusi undangan untuk grup WhatsApp keluarga (validasi dulu di wawancara H5)**
    - *Dampak:* Menengah–Tinggi (tergantung hasil wawancara) — misal tautan grup opsional dengan input nama & kuota terbatas agar tamu dari grup keluarga besar tetap bisa RSVP tanpa membuka celah spam.
    - *Usaha:* Menengah (butuh desain keamanan & rate limit agar selaras dengan D-005/D-006).
11. **Instrumentasi pengukuran ringan (sumber klik upgrade, waktu isi RSVP, rasio buka cover, kartu NPS pasangan)**
    - *Dampak:* Menengah — membuat keputusan harga dan retensi setelah beta berbasis data nyata.
    - *Usaha:* Kecil–Menengah.
12. **Add-on kuota tamu & tambahan sesi di `addon_catalog`**
    - *Dampak:* Menengah — membuka pendapatan tambahan bagi pernikahan besar (> 500 tamu) sebagaimana direncanakan di `docs/BRIEF.md` §11.
    - *Usaha:* Kecil (skema `addon_catalog` sudah ada; tinggal menambah nilai `limit_key` yang diizinkan via migrasi + pgTAP).

### P3 — Tunda / Di Luar Cakupan Saat Ini

- **Editor seret-lepas (*drag-and-drop*) visual penuh di layar ponsel:** tombol naik/turun saat ini sudah ramah keyboard dan cukup untuk fase awal; prioritas lebih tinggi adalah kualitas hasil visual dan unggah foto.
- **Katalog 20+ template tambahan:** jangan menambah jumlah template sebelum 5 template orisinal ini terbukti lolos uji kesan premium pada wawancara.
- **Semua modul Phase 4 (Wedding Organizer multi-klien, referral, admin panel `/admin/*`, layar sapa, mode offline penuh):** sengaja ditunda sampai Gate G1–G3 tuntas dan ada bukti traksi dari pasangan mandiri.

---

## 4. Koreksi Hasil Telaah (Desember 2026)

Lihat [review-2026-12.md](./review-2026-12.md) untuk sumber tiap butir.

### 4.1 Koreksi fakta dan rujukan

- Angka PR #54 di Bagian 1 (Lighthouse, jumlah tes E2E, tangkapan layar) adalah **laporan dari PR #54**, bukan fakta yang bisa diverifikasi dari `main`. Berkas `docs/design/` hanya ada di branch PR #54.
- Rujukan "`docs/BRIEF.md` §11" salah: BRIEF tidak punya bagian bernomor 11. Add-on dibahas di bagian harga dan add-on BRIEF (sekitar baris 137), dan `limit_key` di kode hanya `album.max_storage_mb`, `album.max_photos`, `ai.monthly_tokens`.
- Klaim "kebijakan RLS `invitation-media` sudah ada, tinggal signed URL" **belum diverifikasi**: bucket bertanda publik, batas 5 MB, tolak HTML/SVG (migrasi `20261201000500`), dan kebijakan unggah pemilik harus dicek sebelum usaha "Menengah" dipercaya. D-029 menyebut unggah langsung ke Storage.
- Penilaian "Jauh membaik" pada tabel template di Bagian 1 hanya mengukur jumlah font, CSS, dan ornamen. Itu bukan bukti hilangnya kesan "AI". Penyebab yang lebih konkret: palet token hampir sama di banyak template (krem, sage, pasir, kartu putih, satu aksen kalem), struktur kartu seragam, tampilan kosong tanpa foto (jatuh ke inisial), dan musik sinus. Tambahkan kriteria "tidak terasa AI" yang bisa diuji (uji buta pasangan membandingkan dengan undangan referensi) sebelum menyebutnya membaik.

### 4.2 Urutan prioritas

Aturan di atas P0 melarang kode sebelum validasi, jadi label "kerjakan pertama" bertentangan. Urutan final ditentukan setelah wawancara. Sampai saat itu gunakan rumus sederhana: **dampak (hipotesis) dibagi usaha (hari)**, dan tulis usaha dalam hari, bukan "kecil/menengah". Butir P1 "esensial tamu" (kalender) murah dan layak naik bila usahanya di bawah satu hari.

### 4.3 Butir baru atau yang dipertajam

| Prioritas usulan | Butir | Alasan |
| --- | --- | --- |
| P0 | Open Graph: `og:image` 1200x630 digenerate (`opengraph-image`) berisi nama mempelai, tanggal, dan motif template, kurang dari 100 sampai 300 KB, tanpa nama tamu atau token | Menentukan apakah tautan diketuk; saat ini hanya `title` dan `robots` di `src/app/u/[slug]/page.tsx` |
| P0 | Demo template di beranda dengan tangkapan layar nyata dalam bingkai ponsel dan tautan demo hidup per template | Aset penjualan utama bagi calon pasangan; naikkan dari P1 |
| P0 | Penanganan foto: crop dengan titik fokus, rasio tetap per slot, kompresi dan WebP, fallback ilustrasi bila foto kosong | Unggah foto tanpa penanganan foto menghasilkan tampilan buruk |
| P1 | Pesan untuk tamu tanpa tautan personal ("minta link personal ke pengundang") | Tamu grup tidak bisa RSVP sama sekali |
| P1 | Peringatan "link ini khusus untuk [nama]" dan konfirmasi nama sebelum QR tampil | Mengurangi risiko link terusan |
| P1 | Tombol unduh QR dengan petunjuk tangkap layar | Webview Android sering mengabaikan `download` |
| P1 | Fallback webview: salin rekening tanpa `navigator.clipboard`, lightbox tanpa `<dialog>`, `webkitAudioContext` | Webview lama tidak andal |
| P1 | Pratinjau di editor berdampingan dengan nama dan foto asli; "Uji Cover" jangan P2 | Cover adalah kesan pertama |
| P2 | Tipografi Arab (Amiri atau Scheherazade New, `lang="ar"`, `dir="rtl"`) untuk salam dan ayat, ayat dapat dimatikan | Bukan semua pasangan Muslim; harakat tidak boleh terpotong |
| P2 | Ubah nama `adat-anggun` menjadi netral dan beri label draf; template per adat hanya setelah tinjauan | Lihat problem.md bagian F |
| P2 | Unggah atau tautan musik pilihan pasangan, dengan perhatian lisensi | Pasangan sering ingin lagu sendiri |
| P2 | Anggaran ukuran halaman (misalnya JS awal di bawah 300 KB), muat malas `qrcode`, uji pembesaran font 200 persen | Biaya data tamu |

---

## 5. Prioritas Ulang Setelah Keputusan Wedge Perencanaan (D-036)

Dengan fokus perencanaan, butir gap diurutkan ulang. Ini hipotesis kerja yang diputuskan final setelah wawancara; tulis usaha dalam hari saat dikerjakan.

| Prioritas baru | Butir | Alasan |
| --- | --- | --- |
| P0 | Gladi G1 satu pernikahan penuh (milik pemilik) dan perbaikan instrumentasi perencanaan (event aktivitas, definisi aktif; **selesai**: `planning_activity`, success-criteria.md §6.1) | Check-in dan keandalan Hari H adalah bagian inti yang dijual; tanpa gladi tidak boleh dijual |
| P0 | Wawancara fokus perencanaan (research-plan.md bagian 7) | Wedge baru perlu bukti |
| P1 | Onboarding dan nilai pertama sesi pertama (anggaran terisi cepat, templat checklist per adat) | Metrik North Star baru |
| P1 | Tautan data undangan ke perencanaan: RSVP menggerakkan estimasi katering, tamu tanpa link personal | Pembeda utama: modul saling terhubung |
| P1 | Merge PR #54 (arah visual ditinjau pemilik), Open Graph, fallback webview | Wajah publik tetap harus meyakinkan; turun dari P0 |
| P2 | Penanganan foto, demo template di beranda, unggah foto | Pendukung; naik lagi bila wawancara menunjukkan undangan menentukan keputusan bayar |
| P2 | Tipografi Arab, rename template adat, musik asli | Pendukung |
| Tunda | Menambah template baru | Sama seperti sebelumnya |

Butir pada bagian 3 dan 4.3 yang belum disebut di tabel ini mempertahankan prioritas lama sampai ditinjau ulang.
