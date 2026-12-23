# DECISIONS

Catatan keputusan arsitektur. Status: **disetujui** bersama [SPEC.md](./SPEC.md) pada 16 November 2026. Keputusan baru ditambahkan di bawah dengan nomor berikutnya. Keputusan yang diganti tidak dihapus, hanya ditandai "diganti oleh D-xxx".

Format: konteks, keputusan, konsekuensi.

---

## D-001 Nama produk hanya di satu file

**Konteks.** Nama produk belum final dan akan berganti.
**Keputusan.** `src/config/brand.ts` mengekspor `brand.name`, `brand.tagline`, `brand.domain`. Metadata, email, manifest PWA, watermark, template undangan, PDF, dan pesan wa.me mengimpor dari sana. Aturan lint menolak literal nama produk di file lain.
**Konsekuensi.** Ganti nama cukup satu file. Brief tetap memakai `[NAMA_PRODUK]`.

## D-002 Satu aplikasi Next.js, modul per fitur

**Konteks.** Ada area pengguna login, halaman tamu, mode crew, dan admin.
**Keputusan.** Satu aplikasi dengan route group terpisah, dan kode per modul di `src/features/<modul>`. Tidak memakai monorepo.
**Konsekuensi.** Deploy dan CI sederhana. Halaman undangan dijaga ringan dengan memisahkan bundel: tidak mengimpor komponen dashboard.

## D-003 Akses data lewat supabase-js dan RLS, tanpa ORM

**Konteks.** Brief mewajibkan RLS di semua tabel.
**Keputusan.** Server Components dan Server Actions memakai klien Supabase dengan sesi pengguna, sehingga RLS adalah lapisan otorisasi utama. Tipe dihasilkan dari skema (`supabase gen types`). Input divalidasi dengan zod. Operasi multi-tabel yang harus atomik ditulis sebagai fungsi SQL.
**Konsekuensi.** Tidak ada jalur kode yang melewati RLS tanpa sengaja. Service role hanya dipakai di tiga tempat (D-005), dan itu mudah diaudit.

## D-004 Tenant = wedding, izin per modul di `wedding_members`

**Konteks.** Dua owner, lalu keluarga dan panitia dengan izin lihat, edit, atau tanpa akses per modul.
**Keputusan.** `wedding_members.role` (`owner`, `collaborator`) dan `permissions jsonb` per modul. Dua fungsi `security definer` di skema `private` (`is_owner`, `has_access`) dipakai semua kebijakan.
**Konsekuensi.** Menambah modul berarti menambah satu kunci izin, tanpa migrasi tabel izin. Fungsi `security definer` menghindari rekursi RLS pada `wedding_members`.

## D-005 Tamu dan crew tidak menyentuh database secara langsung

**Konteks.** Tamu dan crew tidak punya akun. Memberi hak ke peran `anon` membuat permukaan serangan lebar dan sulit dibatasi lajunya.
**Keputusan.** `anon` tidak punya hak atas tabel. Semua akses tamu dan crew lewat Route Handler yang memvalidasi token, menerapkan rate limit, lalu memanggil fungsi SQL sempit dengan service role.
**Konsekuensi.** Otorisasi tamu dan crew ada di kode server, jadi butuh tes integrasi sendiri (token salah, dicabut, kedaluwarsa). Sebagai gantinya, kebocoran lewat kebijakan `anon` yang keliru tidak mungkin terjadi.

## D-006 Dua token per tamu

**Konteks.** Link undangan mudah diteruskan. QR dipindai oleh crew.
**Keputusan.** `invite_token` untuk membuka undangan dan RSVP. `qr_token` terpisah untuk check-in. Keduanya 128 bit acak dan bisa diganti per tamu. `invite_token` disimpan apa adanya karena owner perlu menampilkan ulang link. Token crew dan token undangan anggota disimpan sebagai hash.
**Konsekuensi.** Memindai QR tidak memberi akses ke RSVP. Kebocoran database membuka link undangan tamu, dan risiko ini diterima karena isi undangan memang dibagikan ke tamu.

## D-007 Sinkron crew lewat antrean lokal dan delta, bukan Realtime

**Konteks.** Venue sering bersinyal buruk. Crew tidak punya sesi Supabase, sehingga Realtime dengan RLS tidak tersedia untuk mereka tanpa membuat JWT khusus.
**Keputusan.** Perangkat crew menyimpan daftar tamu dan antrean check-in di IndexedDB. Check-in dikirim per batch dengan `client_op_id` (idempoten). Perangkat menarik delta dari server setiap beberapa detik. Dashboard owner tetap memakai Realtime.
**Konsekuensi.** Satu mekanisme untuk online dan offline. Perangkat lain tahu check-in baru dengan jeda beberapa detik, bukan seketika. Selama dua perangkat sama-sama offline, tamu yang sama bisa dipindai di keduanya, dan konflik itu diselesaikan oleh D-008.

## D-008 Check-in ganda dicegah index unik, "yang pertama diterima menang"

**Konteks.** Beberapa perangkat memindai bersamaan, sebagian offline.
**Keputusan.** Index unik parsial `(guest_id, event_session_id) where voided_at is null`. Insert yang bentrok mengembalikan check-in yang sudah ada. Urutan ditentukan waktu terima server, bukan jam perangkat.
**Konsekuensi.** Tidak ada check-in ganda di database dalam kondisi apa pun. Jam perangkat yang salah tidak memengaruhi hasil. Waktu perangkat tetap disimpan untuk laporan.

## D-009 Status tamu diturunkan, bukan disimpan

**Konteks.** Status tamu (belum dikirim sampai check-in) berasal dari beberapa peristiwa.
**Keputusan.** Simpan peristiwanya (`sent_at`, `opened_at`, `rsvps`, `checkins`). View `guest_status` menurunkan status.
**Konsekuensi.** Tidak ada status yang basi atau bertentangan. Filter berdasarkan status memakai view, dan index disiapkan untuk itu.

## D-010 Rupiah sebagai `bigint`, satu modul uang

**Konteks.** Brief melarang float.
**Keputusan.** Semua nominal `bigint` di database dan `number` integer di TypeScript (aman sampai sekitar 9 kuadriliun). Pembagian porsi memakai basis poin, dengan sisa pembulatan dialokasikan secara deterministik. Semua format dan aritmetika lewat `src/lib/money.ts`.
**Konsekuensi.** Jumlah porsi selalu sama dengan totalnya. Tidak ada selisih satu rupiah di laporan.

## D-011 Waktu: `timestamptz` + zona per wedding

**Konteks.** WIB sebagai default, dengan dukungan WITA dan WIT.
**Keputusan.** Simpan `timestamptz`. `weddings.timezone` berisi nama zona IANA. Tanggal tanpa jam (tenggat, jatuh tempo) disimpan sebagai `date` dan ditafsirkan di zona wedding. Label WIB, WITA, WIT ditampilkan di undangan.
**Konsekuensi.** Kedaluwarsa crew ("tanggal acara + 1 hari") dan pengingat dihitung di zona wedding, bukan zona server.

## D-012 Entitlement: snapshot limit di `weddings`, dua fungsi pengecek

**Konteks.** Brief meminta plan dan limit di tabel wedding dengan satu fungsi pengecekan terpusat.
**Keputusan.** `weddings.plan` dan `weddings.limits` (snapshot). Kode aplikasi hanya memakai `src/lib/entitlements.ts`. Database hanya memakai `private.wedding_limit()`, untuk batas yang harus kebal dari panggilan API langsung. Tes memastikan keduanya konsisten.
**Konsekuensi.** Perubahan harga atau paket tidak mengubah wedding yang sudah membeli. Ada dua implementasi (TS dan SQL) yang membaca data yang sama. Duplikasi ini disengaja dan dijaga tes.

## D-013 Undangan sebagai daftar blok sejak awal

**Konteks.** Editor blok baru ada di Fase 3, tetapi undangan rilis di Fase 1.
**Keputusan.** `invitations.sections` berupa daftar blok `{ id, type, visible, data }` sejak Fase 1. Template adalah komponen React di kode yang merender blok tersebut. Fase 1 hanya menyediakan formulir isi dan sakelar visibilitas.
**Konsekuensi.** Fase 3 menambah editor tanpa migrasi data. Template di kode berarti menambah template butuh deploy, dan itu diterima sampai admin template hadir di Fase 4.

## D-014 Render undangan di server, bagian personal tetap ringan

**Konteks.** Target Lighthouse mobile ≥ 85, HP murah, jaringan 3G. Setiap tamu punya link personal.
**Keputusan.** Isi undangan di-cache per slug dan dibatalkan saat owner menyimpan. Data personal (nama, sesi, RSVP) diambil dengan satu kueri berindeks. JavaScript klien hanya untuk hitung mundur, formulir RSVP, galeri, dan musik, dimuat malas. Gambar lewat `next/image`. Font di-host sendiri.
**Konsekuensi.** HTML pertama sudah berisi undangan lengkap. Musik latar tidak pernah diputar otomatis.

## D-015 PWA dengan Serwist, dua cakupan

**Konteks.** Halaman undangan dan halaman scan harus berupa PWA.
**Keputusan.** Service worker lewat Serwist. Mode crew bisa dipasang, dengan app shell di-cache dan data di IndexedDB. Undangan men-cache aset undangan yang pernah dibuka. Manifest dibuat dinamis dan mengambil nama dari `brand`.
**Konsekuensi.** Mode crew tetap terbuka tanpa sinyal setelah sekali dimuat. Offline penuh untuk seluruh aplikasi ditunda ke Fase 4.

## D-016 Rate limit di Postgres

**Konteks.** Endpoint publik wajib dibatasi. Stack wajib tidak menyebut Redis.
**Keputusan.** Penghitung jendela tetap di tabel `private.rate_limits` lewat satu fungsi SQL, di balik antarmuka `rateLimit(key, limit, window)`.
**Konsekuensi.** Tidak ada vendor tambahan. Setiap permintaan publik menambah satu tulis ke database. Bila beban naik, implementasi bisa diganti (misalnya Upstash) tanpa mengubah pemanggil.

## D-017 Impor tamu: parsing di browser, validasi ulang di server

**Konteks.** Impor CSV dan Excel dengan pemetaan kolom dan deteksi duplikat.
**Keputusan.** File diurai di browser (Papa Parse untuk CSV, ExcelJS untuk Excel), jadi file mentah tidak diunggah. Baris hasil pemetaan dikirim ke server, divalidasi ulang, lalu disisipkan dalam satu transaksi. Duplikat dideteksi dari nama dan nomor HP yang dinormalkan, ditandai, dan diputuskan pengguna.
**Konsekuensi.** Sesuai prinsip minimisasi data. Duplikat tidak diblokir oleh constraint, karena dua tamu bernama sama tanpa nomor HP memang bisa ada.

## D-018 i18n: katalog pesan sejak awal, tanpa awalan locale

**Konteks.** UI bahasa Indonesia, siap untuk English.
**Keputusan.** `next-intl` dengan satu locale `id`. Semua teks UI di `messages/id.json`. URL tanpa awalan locale dan slug berbahasa Indonesia. Format angka, uang, dan tanggal lewat util yang sadar locale.
**Konsekuensi.** Menambah English berarti menambah katalog dan pemilih bahasa, tanpa menyentuh komponen.

## D-019 Pengingat lewat Vercel Cron

**Konteks.** Pengingat tenggat tugas dan jatuh tempo pembayaran.
**Keputusan.** Cron harian memanggil `/api/cron/reminders` (dilindungi `CRON_SECRET`). Handler mengisi tabel `notifications` dengan `dedupe_key` unik, lalu mengirim email.
**Konsekuensi.** Pengingat bersifat harian, bukan per jam. Pengiriman ganda dicegah oleh `dedupe_key`.

## D-020 Lapisan abstraksi untuk AI, pembayaran, dan email

**Konteks.** Brief meminta provider AI yang bisa diganti dan gateway pembayaran lewat abstraksi.
**Keputusan.** Tiga antarmuka kecil di `src/lib/ai`, `src/lib/payments`, `src/lib/email`. Setiap antarmuka punya satu implementasi nyata dan satu implementasi palsu untuk tes. Kunci API hanya dibaca di server. Setiap panggilan AI mencatat token ke `ai_usage`.
**Konsekuensi.** Tes tidak memanggil layanan luar. Mengganti provider tidak menyentuh modul fitur.

## D-021 Perubahan data oleh AI selalu lewat usulan

**Konteks.** Setiap aksi AI yang mengubah data wajib dikonfirmasi pengguna.
**Keputusan.** AI tidak punya jalur tulis. Model menghasilkan usulan terstruktur (`ai_actions`). Pengguna melihat perbandingan sebelum dan sesudah, lalu menyetujui. Penerapan berjalan dengan sesi pengguna, sehingga RLS berlaku. Konteks yang dibaca AI juga diambil dengan sesi pengguna.
**Konsekuensi.** AI tidak bisa membaca atau mengubah apa pun yang tidak boleh diakses pengguna itu.

## D-022 Platform tidak pernah menyentuh dana tamu

**Konteks.** Batasan brief untuk amplop digital dan wishlist.
**Keputusan.** Amplop digital hanya menampilkan info rekening dan gambar QRIS yang diunggah pasangan. Wishlist hanya mencatat klaim dan konfirmasi. Tidak ada integrasi pembayaran pada alur tamu. Gateway hanya dipakai untuk pembelian paket (Fase 3).
**Konsekuensi.** Konfirmasi kontribusi dilakukan manual oleh pasangan. Pembayaran lewat platform butuh tinjauan hukum lebih dulu dan berada di luar cakupan.

## D-023 Konten adat dan administrasi berstatus draf sampai direviu

**Konteks.** Brief mewajibkan reviu manusia.
**Keputusan.** `content_templates.review_status` bernilai `draft` atau `reviewed`. Item yang berasal dari template draf membawa `needs_review` dan label "draf, belum direviu" di UI. Berkas administrasi selalu disertai catatan agar pengguna mengecek ke instansi terkait.
**Konsekuensi.** Template adat bisa dikembangkan tanpa tampil sebagai informasi resmi. Reviu oleh narasumber adat perlu dijadwalkan sebelum Fase 2 rilis.

## D-024 Tes RLS dengan pgTAP

**Konteks.** Tes RLS otomatis wajib.
**Keputusan.** pgTAP lewat `supabase test db`, dijalankan di CI terhadap Supabase lokal. Satu berkas tes per tabel dengan matriks peran yang sama. Logika murni diuji dengan Vitest.
**Konsekuensi.** CI butuh Docker di runner (tersedia di GitHub Actions) dan bertambah beberapa menit.

## D-025 Perkakas

**Keputusan.** pnpm, Node LTS, ESLint + Prettier, Vitest, Playwright, Supabase CLI. Versi Next.js stabil terbaru saat scaffold, dikunci di lockfile.

## D-026 Hak tabel dan fungsi diberikan satu per satu

**Konteks.** Supabase memberi `anon` dan `authenticated` hak penuh atas setiap tabel baru di `public`, dan Postgres memberi `PUBLIC` hak `execute` atas setiap fungsi baru. D-005 menuntut `anon` tanpa hak apa pun.
**Keputusan.** Migrasi pertama mencabut hak bawaan untuk `anon` dan `authenticated`. Setiap migrasi yang menambah tabel atau fungsi mencabut hak dari `public`, `anon`, `authenticated`, lalu memberi hak yang dibutuhkan secara eksplisit ke `authenticated`. Tes pgTAP tiap tabel memeriksa bahwa `anon` ditolak.
**Konsekuensi.** Lupa memberi hak membuat fitur gagal dengan jelas (42501), bukan terbuka diam-diam. Tabel tanpa hak `insert` tidak bisa diisi klien walau ada kebijakan RLS yang keliru.

## D-027 Anggota hanya masuk lewat fungsi

**Konteks.** SPEC mengizinkan owner menulis `wedding_members`. Insert langsung berarti owner bisa menambahkan `user_id` siapa pun tanpa persetujuan orang itu.
**Keputusan.** Klien tidak punya hak `insert` pada `weddings` dan `wedding_members`. Baris dibuat oleh `create_wedding()` dan `accept_wedding_invite()`. Yang kedua mewajibkan email akun sama dengan email undangan. Owner tetap bisa mengubah izin dan mengeluarkan anggota.
**Konsekuensi.** Tidak ada anggota tanpa undangan yang diterima sendiri. Menerima undangan dilakukan dengan tombol (POST), bukan saat link dibuka, supaya pemindai link di email tidak memicunya.

## D-028 Uji database lokal tanpa Docker

**Konteks.** Lingkungan pengembangan cloud tidak bisa mengunduh image Supabase.
**Keputusan.** Sumber kebenaran tetap `supabase test db` di CI. Untuk putaran cepat, migrasi dan pgTAP juga dijalankan di Postgres polos dengan tiruan kecil (peran `anon`, `authenticated`, `service_role`, skema `auth`, `auth.uid()`). Migrasi hanya memakai fitur yang ada di keduanya.
**Konsekuensi.** Perilaku khusus Supabase (Auth, Storage, Realtime) tidak teruji secara lokal di lingkungan itu, hanya di CI atau proyek hosted.

## D-029 Lampiran: unggah langsung ke Storage, metadata diisi database

**Konteks.** Body Server Action dibatasi 1 MB, dan Vercel membatasi body fungsi. Metadata lampiran yang diisi klien bisa tidak cocok dengan file aslinya.
**Keputusan.** Server membuat signed URL unggah dengan sesi pengguna, browser mengirim file langsung ke bucket privat `wedding-files`, lalu server mencatat `attachments`. Path objek `{wedding_id}/{modul}/{entity_id}/{uuid}.{ext}`. Kebijakan `storage.objects` memeriksa `private.has_access()` dari dua segmen pertama. Trigger menolak metadata tanpa objek dan menyalin ukuran serta tipe dari objek. Unduhan lewat route aplikasi yang membuat signed URL 60 detik. Batas ukuran dan tipe ditegakkan bucket. HTML dan SVG ditolak.
**Konsekuensi.** Tipe file adalah yang dinyatakan pengunggah, isinya tidak diperiksa. Karena itu unduhan selalu dikirim sebagai `attachment`. SQL tidak boleh menghapus objek, jadi aplikasi menghapusnya lewat Storage API. Unggahan yang terputus, dan penghapusan wedding (modul 1.9), bisa meninggalkan objek yatim yang perlu dibersihkan.

## D-030 Batas atas nominal dan arti "sisa anggaran"

**Konteks.** Aplikasi menjumlahkan Rupiah sebagai integer JavaScript (D-010). Kolom `bigint` menerima angka di atas 2^53, jadi satu baris yang diisi lewat API bisa membuat halaman anggaran wedding itu gagal dibuka.
**Keputusan.** Constraint database membatasi nominal sampai 1 triliun, harga per orang sampai 100 juta, dan jumlah orang sampai 20.000. Angka yang sama ada di `src/lib/limits.ts`, dijaga tes. "Sisa anggaran" berarti total anggaran dikurangi pembayaran terikat (terjadwal dan lunas), bukan dikurangi jumlah estimasi. Selisih estimasi terhadap total ditampilkan sebagai peringatan terpisah.
**Konsekuensi.** Penjumlahan ribuan baris tetap di dalam integer aman. Dasbor dan halaman anggaran memakai satu perhitungan (`summarizeBudget`), termasuk item per orang. Kartu anggaran di dasbor hanya tampil bagi yang punya izin modul `budget`.

## D-031 Supabase di-host sendiri untuk MVP dan beta

**Konteks.** Jatah dua proyek aktif paket Free Supabase sudah terpakai. Paket Pro menambah biaya bulanan. Sudah ada server sendiri dengan kapasitas cukup. Diputuskan pemilik produk pada 29 November 2026, menggantikan usulan proyek hosted di SPEC pertanyaan 6.
**Keputusan.** Menjalankan inti Supabase (Postgres 17, Auth, PostgREST, Storage, gateway) dengan konfigurasi resmi yang dipatok, lihat `infra/supabase/`. Postgres hanya di loopback, gateway hanya di jaringan privat, dan reverse proxy publik hanya meneruskan Auth, REST, dan Storage. Aplikasi tetap di Vercel region `sin1`. Instance uji terpisah dipakai untuk pgTAP dan pengembangan.
**Konsekuensi.** Tanpa biaya langganan. Backup, uji pulih, pembaruan keamanan, SMTP, dan pemantauan menjadi tanggung jawab sendiri, dan satu server berarti tanpa cadangan bila mati. `get_advisors` diganti `supabase db advisors`, yang tidak memeriksa setelan Auth seperti di dashboard hosted. Tinjau ulang sebelum ada pelanggan berbayar. Kode aplikasi tidak berubah bila pindah ke hosted: cukup ganti URL dan kunci serta pindahkan data.

## D-032 Aplikasi di-deploy ke server sendiri (OCI), bukan Vercel

**Konteks.** Supabase sudah berjalan di server sendiri (D-031). Pemilik produk memutuskan aplikasi juga berjalan di server OCI sendiri. Ini menggantikan bagian "aplikasi tetap di Vercel region `sin1`" pada D-031 dan "di-deploy ke Vercel" di SPEC.
**Keputusan.** `next build` memakai `output: "standalone"`, `Dockerfile` membuat image kecil, dan job `deploy` di `ci.yml` mengirim image lewat SSH ke server setelah `check` dan `database` lulus di `main`. Nginx di server menjadi satu-satunya yang terbuka ke internet. Lihat `infra/app/`.
**Konsekuensi.** Tanpa registry dan tanpa biaya Vercel. Backup, pembaruan OS, TLS, dan pemantauan menjadi tanggung jawab sendiri, dan satu server berarti downtime beberapa detik tiap deploy serta tanpa cadangan bila server mati. Vercel Cron (D-019) tidak tersedia: pengingat harian harus dipanggil dari timer systemd. Migrasi database tetap manual. `vercel.json` tidak dipakai lagi. Bila server aplikasi hanya punya IP privat, job `deploy` masuk lewat host perantara (`DEPLOY_JUMP_HOST`, user tanpa shell yang hanya boleh meneruskan ke port SSH server aplikasi); detailnya di `infra/app/README.md`.

## D-033 Cloudflare Free + R2 untuk edge, media, dan backup off-site

**Konteks.** Server tunggal OCI tanpa cadangan off-site rentan kehilangan data, dan penyimpanan media lokal (`STORAGE_BACKEND: file`) tidak skalabel untuk album foto tamu di Fase 3. Diputuskan pada 1 Desember 2026 (DG-04).
**Keputusan.** Menggunakan Cloudflare Free untuk DNS, WAF, CDN, dan Turnstile, serta Cloudflare R2 (kompatibel S3, tanpa biaya egress) untuk penyimpanan media/album dan salinan backup terenkripsi off-site (strategi 3-2-1 bersama OCI Object Storage).
**Konsekuensi.** Biaya infrastruktur tambahan mendekati nol di skala MVP–Fase 2. Cloudflare menjadi sub-prosesor baru yang wajib dicantumkan di `/privasi` (UU PDP). Daftar bucket pusat (`WEDDING_STORAGE_BUCKETS`) wajib mencakup R2 agar ikut penghapusan wedding dan GC objek yatim. Semua artefak backup (dump database, `globals.sql`, arsip Storage, `db-config`, `.env`) dienkripsi dengan `age` sebelum disimpan atau diunggah, bukan hanya `.env`; kunci privat disimpan di luar server. Penghapusan data (UU PDP) tetap perlu menunggu siklus retensi backup.

## D-034 Jaringan privat VPS↔OCI dan rate limit auth tanpa shared-IP lockout

**Konteks.** Saat Server Action memanggil GoTrue dari satu IP egress server, batas bawaan GoTrue (30 req/5 menit per IP) terpakai bersama seluruh pengguna sehingga satu pelaku bisa mengunci semua orang. Selain itu `proxy_pass` HTTP polos antar-VM tidak terenkripsi. Diputuskan pada 1 Desember 2026 (DG-05).
**Keputusan.** Komunikasi antar-VM memakai tunnel WireGuard `/30` (atau loopback bila aplikasi dan Supabase berada di satu VM OCI). Alur auth publik (daftar, masuk, lupa sandi) dijalankan dari browser dengan proteksi Cloudflare Turnstile agar rate limit GoTrue bekerja per IP klien asli.
**Konsekuensi.** Menghilangkan risiko penguncian massal pada auth tanpa membuka akses database ke internet. Membutuhkan konfigurasi kunci situs/rahasia Turnstile dan validasi origin CORS yang ketat pada gateway Envoy.

## D-035 Midtrans untuk payment gateway usaha pribadi dan Resend terpadu untuk email

**Konteks.** Mireva dijalankan sebagai usaha pribadi/perorangan tanpa badan hukum PT/CV pada tahap awal. Per kebijakan resmi 2026, Xendit mewajibkan badan hukum PT/CV, sementara Midtrans menerima registrasi Individu dengan KTP + NPWP pribadi. Di sisi email, GoTrue SMTP dan email aplikasi perlu satu penyedia dengan reputasi kirim baik sebelum pendaftaran publik dibuka. Diputuskan pada 1 Desember 2026 (DG-06, DG-07).
**Keputusan.** Memilih Midtrans sebagai implementasi pertama di balik abstraksi `src/lib/payments/` (D-020) dengan metode utama QRIS, GoPay, dan Virtual Account; wedding `beta` di-*grandfather* gratis seumur hidup wedding tersebut. Memilih Resend terpadu untuk email transaksional aplikasi (HTTP API) dan SMTP GoTrue (port 587) dengan SPF/DKIM/DMARC aktif sebelum `DISABLE_SIGNUP=false`.
**Konsekuensi.** Dapat langsung menerima pembayaran legal atas nama pribadi tanpa menunggu pendirian PT/CV; kartu kredit/disbursement tambahan dapat dibuka kemudian lewat adapter baru (mis. Xendit) jika kelak berbadan hukum. Pendaftaran KYC Midtrans harus dimulai sejak awal Fase 2/3 karena lead time verifikasi.

## D-036 Wedge produk: perencanaan pernikahan, undangan sebagai fitur pendukung

**Konteks.** Telaah discovery Desember 2026 ([docs/product/review-2026-12.md](./product/review-2026-12.md)) menemukan dua dokumen yang menunjuk pembeda berbeda: `BRIEF.md` memposisikan Mireva di perencanaan dan keuangan, sedangkan `docs/product/problem.md` menganggap undangan sebagai pendorong utama orang membayar. Belum ada data pengguna primer untuk salah satunya, dan pesaing undangan digital berharga jauh di bawah harga rencana (belum terverifikasi). Diputuskan oleh pemilik produk pada 13 Desember 2026.
**Keputusan.** Wedge Mireva adalah **perencanaan pernikahan dalam satu alur** (checklist, anggaran dan pembagian biaya, vendor, daftar tamu dan RSVP, rekap amplop, check-in, laporan akhir, asisten AI). Undangan digital tetap dibangun dan dijaga mutunya, tetapi berperan sebagai **fitur pendukung** yang menyambung ke data perencanaan (RSVP mengubah estimasi katering, check-in mencatat amplop), bukan alasan tunggal untuk membayar.
**Alternatif yang ditolak.** (1) Wedge undangan: bersaing langsung di kategori dengan harga pesaing yang jauh lebih rendah dan sangat bergantung pada selera visual yang belum tervalidasi. (2) Dua wedge setara: menyebar fokus riset, harga, dan pesan penjualan pada tahap tanpa pengguna.
**Konsekuensi.** Metrik, riset, dan prioritas gap disusun ulang di sekitar nilai perencanaan ([docs/product/wedge-perencanaan.md](./product/wedge-perencanaan.md)). Redesain template (PR #54) tetap bernilai tetapi tidak lagi menjadi pintu masuk penjualan; premium dan harga diuji sebagai bundel perencanaan, bukan sebagai harga undangan. Keputusan ini adalah **hipotesis kerja** sampai wawancara selesai dan dapat dibalik bila data menunjukkan sebaliknya. Tidak ada perubahan kode atau skema.

## D-037 Gaya antarmuka baru menggantikan "Kertas & Daun"

**Konteks.** Target pengguna utama Mireva adalah pasangan Gen Z. Tema "Kertas & Daun" (krem, hijau tua, judul serif Fraunces) terasa formal dan dewasa untuk kelompok itu. Prototype gaya baru dibuat dan ditinjau pemilik produk pada 14 sampai 17 Desember 2026. Acuan visualnya ada di [docs/design/prototype-app/](./design/prototype-app/README.md). Diputuskan oleh pemilik produk pada 17 Desember 2026 lewat chat ("perpaduan keduanya, karena target utamanya anak gen z", lalu "langsung merge aja tiap proses").
**Keputusan.** Antarmuka pasangan memakai perpaduan coquette dan Gen Z: latar pink muda (`#FFF2F6`), merek pink panas (`#D3166B`), tinta plum (`#3B1E2F`), judul Plus Jakarta Sans tebal (Fraunces dihapus), kontrol berbentuk pil, kartu bersudut 24px, dan bilah navigasi bawah berbentuk pil gelap yang melayang. Token `green*` diganti menjadi `nav*`. Bahasa layar pasangan menjadi santai ("kamu"). Layar tamu dan teks hukum tetap formal.
**Alternatif yang ditolak.** (1) Mempertahankan "Kertas & Daun": paling aman tetapi tidak cocok dengan target. (2) Coquette murni: manis, tetapi kurang cocok dengan pengguna yang terbiasa dengan antarmuka tebal dan berani.
**Konsekuensi.** Dikerjakan dalam tiga sprint (fondasi token dan navigasi, beranda bento dan bahasa, preset kategori dan ikon). Palet baru diuji kontras WCAG AA lewat `tests/unit/design-tokens.test.ts`. Warna aksen template undangan tidak berubah karena merupakan data produk. Keputusan ini visual dan dapat dibalik tanpa migrasi. Belum divalidasi dengan pengguna nyata; wawancara perencanaan (D-036) tetap berjalan.

## D-038 Nada teks aplikasi pasangan: "kamu" dan "Komitmen"

**Konteks.** Setelah gaya visual baru (D-037), teks aplikasi masih memakai "Anda" dan istilah "Terikat" untuk jumlah yang sudah disepakati dengan vendor. Pemilik produk menilai keduanya terlalu formal untuk pasangan Gen Z dan meminta "Komitmen" sebagai pengganti "Terikat".

**Keputusan.** Layar pasangan memakai "kamu". Teks hukum (`legal`) dan halaman untuk tamu (`publicInvitation`) tetap formal dengan "Anda". Istilah "Terikat" menjadi "Komitmen" di semua teks tampilan. Nama di kode (`committed`) tidak berubah. Tes `tests/unit/copy-tone.test.ts` menjaga aturan ini.

**Alternatif yang ditolak.** Menulis ulang semua teks dengan gaya gaul penuh: berisiko membuat pesan galat dan teks hukum ambigu, dan perlu uji bahasa dengan pengguna dulu.

**Konsekuensi.** Teks baru di luar daftar pengecualian wajib memakai "kamu". Kalimat yang sudah memakai "kamu" tetap perlu ditinjau satu per satu bila nadanya masih kaku.


## D-039 Halaman depan baru: panggung hero, pita modul, bento fitur

**Konteks.** Halaman depan (`/`) masih berupa hero dua kolom, tiga langkah, dan penutup. Sejak D-037 hanya token yang berganti, jadi halaman pertama yang dilihat calon pengguna terasa lebih polos dari dasbor di dalamnya.

**Keputusan.** Halaman depan diganti dengan kartu contoh dasbor yang miring dan stiker melayang di hero, judul dengan garis penanda pada "Hari H", pita modul yang berjalan, bento lima petak fitur dengan isi contoh, tiga langkah bernomor stiker, dan penutup berpanel gelap. Semua warna lewat token D-037. Animasi hanya `transform` dan `opacity`, hanya aktif saat `prefers-reduced-motion: no-preference`, dan konten tetap terlihat tanpa skrip. Gerak yang dipicu gulir memakai `animation-timeline: view()` sebagai peningkatan bertahap dan tanpa opacity. Isi petak adalah contoh tetap yang diberi catatan, bukan angka pengguna, testimoni, atau logo.

**Alternatif yang ditolak.** Pustaka animasi JavaScript (menambah berat halaman yang diukur Lighthouse) dan hitung naik angka di hero (komponen kartu dipakai bersama dasbor).

**Konsekuensi.** `tests/unit/landing.test.ts` menjaga batas kata, aturan animasi, dan tanpa warna literal. Pemeriksaan axe di `tests/e2e/smoke.spec.ts` berjalan dengan gerak dikurangi supaya pembacaan kontras tidak terjadi di tengah animasi. Pengaturan itu tidak berlaku global karena tes cover undangan butuh animasi normal.

## D-040 Revamp editorial halaman depan (`/`) terpisah dari token `/app`

**Konteks.** Setelah D-039 diterapkan, pemilik menilai halaman depan (`/`) masih terlalu terasa seperti template generik (stiker melayang, kartu miring, *radial glow*, stabilo judul, marquee pil pastel, dan ikon hati dekoratif). Proposal revamp editorial (`mireva-homepage-revamp.html`) disetujui pemilik pada 20 Desember 2026 sebagai pintu utama Mireva.

**Keputusan.** Halaman depan `/` memakai arah visual editorial "Meja Rencana" lewat *scope* token lokal `.lp-editorial` di `src/app/globals.css`: latar kertas katun gading (`#F4F1EA`), tinta plum gelap (`#2B1622`), aksen berry hemat (`#B8135B` / `#9D0E4D`), judul `Instrument Serif` yang dimuat khusus di `src/app/page.tsx`, monogram geometris `M` dari `src/app/icon.svg`, foto editorial WebP (`public/images/landing/`), jendela ruang kerja nyata, simulator interaktif tamu→katering→pembagian biaya (memakai `formatRupiah` dan `allocateByBasisPoints`), alur 4 tahap, ledger keuangan, etalase 5 template (dengan label netral `Nusantara Klasik`), panel gelap mode kru Hari H luring, pratinjau harga tanpa angka hardcoded (menaut ke `/harga`), FAQ semantik `<details>`, dan penutup tenang. Token `:root` `D-037` untuk aplikasi `/app` **tidak diubah**.

**Alternatif yang ditolak.** (1) Mengubah `:root` seluruh aplikasi `/app` sekaligus: melebihi cakupan persetujuan halaman depan dan mengubah puluhan layar yang sudah lulus verifikasi `D-037`. (2) Menampilkan harga placeholder hardcoded di `/`: berisiko berbeda dari `plans.price_idr` saat harga final ditetapkan.

**Konsekuensi.** `tests/unit/design-tokens.test.ts` tetap hijau tanpa perubahan. `tests/unit/landing.test.ts` diperbarui untuk memverifikasi kontras WCAG AA seluruh pasangan token `.lp-editorial`, gerak terbatas di `prefers-reduced-motion: no-preference`, tanpa ikon hati/marquee/glow, dan tautan `/daftar` + `/harga` + legal. Harga di `/` menaut ke `/harga` yang membaca nilai langsung dari database.

## D-041 Arah template undangan baru (premium) + penyelarasan `GuestEssentials` & Arab RTL otomatis

**Konteks.** Pemilik produk menilai tampilan 5 template undangan yang ada (`kertas-klasik`, `daun-botani`, `senja-terakota`, `minimalis-modern`, `adat-anggun`) belum cukup kuat secara estetika editorial. Audit kode menunjukkan `PublicGuestRsvpSlot` sudah sebagian di-override CSS tiap template, tetapi `GuestEssentials` (Kalender, Wishlist Kado, Album) masih berupa tautan polos tanpa gaya template. Disepakati lewat sesi `/grill-with-docs` pada 20 Desember 2026.

**Keputusan.** (1) **Tambah `template_key` baru** (tidak menimpa 5 template lama agar undangan tersimpan tetap kompatibel) lewat migrasi SQL yang memperbarui `CHECK constraint` `public.invitations.template_key` dan trigger `invitations_premium_guard`. (2) Sebelum migrasi dan kode produksi ditulis, bangun **prototipe UI 3 varian berbeda struktur** (`malam-editorial`, `majalah-katun`, `surat-monogram`) lalu promosikan **1 pemenang terbaik** (atau sesuai pilihan pemilik setelah meninjau prototipe) ke tier **Premium** (`invitation.premium_templates`). (3) **Dukungan tipografi Arab opsional tanpa migrasi kolom:** baris di `couple.data.quote` yang mengandung karakter Unicode Arab (`/[\u0600-\u06FF]/`) dirender otomatis dengan `dir="rtl"`, `lang="ar"`, dan font `Amiri` dengan `line-height` lega (font tetap 0 KB untuk undangan tanpa teks Arab). (4) **Fallback foto kosong elegan** tanpa bingkai inisial yang sepi, serta **penyelarasan visual `GuestEssentials`** di 5 template lama maupun template baru.

**Alternatif yang ditolak.** (1) Menimpa salah satu template lama di tempat: menghindari migrasi DB, tetapi berisiko mengubah visual undangan yang sudah disimpan pengguna. (2) Menambah kolom `arabic_quote` baru di skema `sections`: memaksa perubahan skema editor dan UI padahal deteksi baris Unicode di kolom `quote` sudah memenuhi kebutuhan tanpa risiko regresi. (3) Memasukkan *dress code*/parkir dan *crop focal point* sekarang: ditunda ke iterasi berikutnya agar cakupan perubahan skema tetap ramping.

**Konsekuensi.** Implementasi produksi wajib menyertakan migrasi SQL (`20261221000100_add_sinema_hangat_template.sql`, diterapkan manual di produksi sebelum merge per `docs/STATUS.md`), sinkronisasi `PREMIUM_TEMPLATE_KEYS` ↔ `invitations_premium_guard`, tes kontras WCAG AA, `axe-core`, dan Lighthouse mobile ≥ 85. **Keputusan pemenang (20 Desember 2026):** setelah prototipe v3 modern & interaktif (`mireva-template-modern-v3.html`: `sinema-hangat`, `galeri-hidup`, `kinetik-minimal`) dan arahan pemilik (*"seamless, integrated, dan nyaman"*), **`sinema-hangat`** dipilih untuk dipromosikan pertama karena seluruh 5 template sebelumnya bernuansa terang — sehingga segmen gelap malam sinematik melengkapi katalog dengan tab sesi interaktif, salin alamat 1 ketuk, deteksi Arab RTL otomatis (`Amiri` tanpa preload paksa; aktif di `sinema-hangat` terlebih dulu agar tidak mengubah 5 berkas CSS lama sekaligus), fallback tipografis tanpa bingkai inisial sepi, dan penyelarasan `GuestEssentials` di seluruh 6 template. Validasi tema kustom (`validateCustomTheme`) ikut membaca kontras terhadap `template.cardBg` agar aksen gelap seperti `sinema-hangat` tetap sah.

## D-042 Sistem desain terpadu "Plum, Cream & Lime" dan shell navigasi atas 5 menu

**Konteks.** Sebelumnya aplikasi terpecah antara pintu publik editorial (`D-040`: gading dan berry) dan ruang kerja pasangan (`D-037`: pink pastel dengan sidebar 20 item yang tidak urut per grup sehingga header grup berulang). Pemilik produk menyetujui arah visual baru berbasis 5 mockup eksplorasi (23 Desember 2026) untuk menyatukan halaman depan, ruang kerja pasangan, studio undangan, dan mode kru Hari H dalam satu bahasa visual khas Indonesia modern.

**Keputusan.**
- **Palet terpadu:** latar *warm cream* (`#FCF8F2`), permukaan putih (`#FFFFFF`), linen lembut (`#F3ECE3`), *deep royal plum* (`#2E0B22`) sebagai tinta utama, panel gelap, dan tombol primer, plum elevasi (`#411432`), aksen *botanical lime* (`#E4F56B`) **hanya** sebagai isian pil/tombol dengan teks plum gelap (`#2E0B22`) atau sorotan teks di atas plum gelap, serta tautan merek `#6A154A`. Token semantik baru: `ok`/`ok-wash` dan `komitmen`/`komitmen-wash` selain `soon` dan `late`.
- **Tipografi:** `Instrument Serif` (normal dan italic) dipakai untuk `--font-heading` di seluruh aplikasi, dipasangkan dengan `Plus Jakarta Sans` (`--font-sans`) dan `DM Mono` (`--font-mono`, `tabular-nums`). `Fraunces` tetap tidak dipakai.
- **Identitas merek:** logo bunga 8-kelopak (`src/components/brand-mark.tsx` dan `src/app/icon.svg`) serta aksen garis botani tipis SVG (`src/components/botanical-flourish.tsx`) tanpa hex literal.
- **Navigasi ruang kerja:** sidebar kiri 20 item diganti bilah atas 5 menu utama (`Beranda`, `Agenda`, `Anggaran`, `Vendor`, `Tamu`), pita `SubNav` kontekstual untuk rute sekunder, dropdown akun/pengaturan di avatar, pencarian cepat `⌘K` (`CommandPalette`), serta `BottomNav` pil gelap mobile dengan indikator aktif lime.
- **Cakupan Tahap 1:** token `:root` dan `.lp-editorial`, shell `/app` dan `/app/w/[weddingId]`, serta 5 layar utama (`/`, `/dasbor`, `/anggaran`, `/undangan`, `/crew/[token]/*`). Aturan nada teks `D-038` (`kamu` dan `Komitmen`), `D-001` (`brand.name`), `D-014` (ringan 3G, tanpa autoplay musik), dan `D-022` (tanpa harga paket hardcoded di `/`) tetap berlaku penuh.

**Alternatif yang ditolak.** (1) Mempertahankan dua dunia visual terpisah (`D-040` vs `D-037`): menimbulkan loncatan gaya drastis setelah login. (2) Memakai teks lime di atas latar cream/putih: gagal kontras WCAG AA. (3) Memakai screenshot mockup sebagai gambar UI: tidak responsif, berat di 3G, dan tidak dinamis terhadap data.

**Konsekuensi.** `tests/unit/design-tokens.test.ts` diperbarui untuk mengunci kontras AA seluruh token `D-042`, `themeColor`/`theme_color` (`#2E0B22`), `background_color` (`#FCF8F2`), serta `--font-heading: var(--font-instrument-serif)`. Tidak ada migrasi database. Layar sekunder di luar 5 layar utama otomatis mewarisi token `:root` baru dan akan dipoles lebih lanjut pada tahap berikutnya.

