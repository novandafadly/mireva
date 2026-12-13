# Peta Perjalanan Pengguna (User Journey Map) — Mireva

Dokumen ini memetakan perjalanan setiap peran pengguna Mireva dari awal hingga akhir berdasarkan peran di [docs/BRIEF.md](../BRIEF.md) dan alur fungsional di [docs/SPEC.md](../SPEC.md) §6.

Dua peran utama — **Pasangan (Owner)** dan **Tamu** — dibahas secara mendalam sampai ke emosi, hambatan (*pain point*), dan momen penentu (*moment of truth*, yaitu titik singkat saat pengguna memutuskan percaya, lanjut, membayar, atau pergi). Empat peran lainnya — **Panitia/Keluarga**, **Crew Hari H**, **Admin Internal**, dan **Wedding Organizer (Phase 4)** — dirangkum secara padat.

> **Catatan sumber:** Fakta titik sentuh (*touchpoint*) dan hambatan teknis mengacu langsung pada implementasi Mireva di branch `main` serta draf redesign template di PR #54. Bagian emosi dan ekspektasi pengguna merupakan hipotesis awal yang perlu diuji melalui [research-plan.md](./research-plan.md).

---

> **Status bukti (telaah Desember 2026):** Kutipan, angka waktu (misalnya "kurang dari 15 detik", "30 menit pertama", "H-7") dan emosi pada tabel di bawah adalah **ilustrasi asumsi**, bukan data riset. Anggap setiap sel emosi, pain point, dan momen penentu sebagai **[A] asumsi** dan hal yang ditandai kode atau repo sebagai **[F] fakta**. Peta ini baru menjadi bukti setelah wawancara di [research-plan.md](./research-plan.md). Lihat [review-2026-12.md](./review-2026-12.md).

## 1. Perjalanan Pasangan (Owner) — Mendalam

Pasangan terdiri dari satu atau dua akun pemilik (`role = 'owner'`) yang mengelola seluruh persiapan, undangan, tamu, dan hari acara untuk satu pernikahan.

### Ringkasan Alur End-to-End

1. Menemukan & menilai platform
2. Daftar & *onboarding* (pengisian awal)
3. Merancang undangan & memilih template
4. Pratinjau, keputusan paket berbayar, & publikasi
5. Menyiapkan daftar tamu & menyebarkan lewat WhatsApp
6. Memantau RSVP, ucapan, & kado
7. Menjalankan Hari H bersama panitia & kru
8. Penutupan pasca-acara (album, ucapan terima kasih, laporan akhir)

### Pemetaan Mendalam per Tahap

| Tahap | Tujuan Pasangan | Tindakan Nyata | Titik Sentuh (*Touchpoint*) | Emosi (Hipotesis) | Hambatan (*Pain Point*) | Momen Penentu (*Moment of Truth*) |
| --- | --- | --- | --- | --- | --- | --- |
| **1. Menemukan & menilai** | Memastikan Mireva bisa menghasilkan undangan yang bagus sekaligus membantu urusan pernikahan tanpa ribet. | Membuka halaman depan, mencari contoh desain undangan, mengecek harga paket gratis vs berbayar. | Halaman `/` dan `/harga`. | Penasaran sekaligus skeptis ("jangan-jangan desainnya biasa saja atau ada biaya tersembunyi"). | Halaman `/` tidak memamerkan satu pun contoh template undangan dan tidak menautkan `/harga`; contoh di halaman depan hanya dasbor perencanaan dan malah menyebut "undangan cetak". | **Momen 1 (10 detik pertama di `/`):** apakah pasangan melihat bukti visual kualitas undangan yang membuat mereka ingin langsung mencoba? |
| **2. Daftar & *onboarding*** | Mendapatkan rencana awal dan ruang kerja bersama pasangan secepat mungkin. | Mendaftar via email/Google, mengisi 5 langkah wizard (`/app/baru`), lalu mengundang akun pasangan lewat `/pengaturan/anggota`. | `/daftar`, `/app/baru`, `/dasbor`, `/gabung/[token]`. | Antusias, lega jika rencana awal langsung muncul. | Jika Resend belum aktif, tautan undangan pasangan harus disalin manual; template adat masih berstatus draf belum direviu manusia. | **Momen 2 (Masuk dasbor pertama kali):** apakah checklist, hitung mundur, dan anggaran terasa relevan dengan adat dan skala acara mereka? |
| **3. Merancang undangan & memilih template** | Membuat undangan yang terasa personal, sesuai tema warna/adat, dan pantas dilihat keluarga besar. | Memilih 1 dari 5 template, mengisi nama mempelai/orang tua, kutipan, kisah, foto sampul/galeri, rekening/QRIS, musik, urutan blok, dan warna/font kustom (atau impor palet dari moodboard). | `/undangan`, `/moodboard`, `/acara`. | Awalnya bersemangat, lalu mudah frustrasi bila proses teknis menghambat. | Tidak ada tombol unggah foto dari ponsel (harus tempel URL gambar mentah); pemilih template hanya kotak warna + teks tanpa gambar pratinjau; hanya 1 rekening di formulir walau skema mendukung 5; tidak ada *live preview* berdampingan; musik bawaan masih bunyi sintetik gelombang sinus. | **Momen 3 (Melihat hasil undangan dengan nama & foto sendiri):** apakah pasangan langsung merasa "ini cantik dan terasa seperti kami", atau malah merasa kaku seperti buatan AI? |
| **4. Pratinjau, keputusan upgrade, & publikasi** | Meyakinkan diri dan orang tua bahwa undangan siap disebar, lalu memutuskan apakah perlu membayar paket berbayar. | Membuka `/undangan/pratinjau`, membandingkan template gratis vs premium, memeriksa batas tamu/watermark, lalu membayar via Midtrans di `/pengaturan/paket` atau langsung mengubah status ke `published`. | `/undangan/pratinjau`, `/undangan`, `/pengaturan/paket`, Midtrans Snap. | Ragu-ragu dan sensitif terhadap penilaian orang tua; menimbang apakah harga sebanding dengan tampilan. | Template premium yang terkunci hanya berupa tombol mati (*disabled*) tanpa bisa dicoba pratinjaunya; tidak ada tautan langsung "Upgrade untuk buka template ini" di sebelah template terkunci; pratinjau membuka langsung tanpa sampul (*cover*) sehingga pasangan tidak melihat pengalaman pembuka yang dilihat tamu. | **Momen 4 (Keputusan bayar & persetujuan orang tua):** saat pasangan memperlihatkan pratinjau ke pasangan/orang tua — apakah cukup memukau untuk membayar Rp149.000–Rp199.000 demi menghapus watermark dan membuka template premium? |
| **5. Menyiapkan tamu & menyebar lewat WhatsApp** | Memasukkan ratusan tamu dengan cepat dan menyebarkan tautan personal tanpa salah nama atau salah sesi. | Mengimpor Excel/CSV di `/tamu/impor`, mengatur grup/sesi/kuota pax, menyunting pesan pengantar WhatsApp, lalu menekan tombol kirim `wa.me` atau salin tautan di `/undangan/kirim`. | `/tamu`, `/tamu/impor`, `/undangan/kirim`, WhatsApp di ponsel. | Fokus di awal, cepat lelah dan cemas salah kirim saat jumlah tamu ratusan. | Daftar kirim di `/undangan/kirim` tidak punya pencarian, filter (mis. "belum dikirim" atau per grup), maupun indikator progres pengiriman; pratinjau link di WhatsApp tampil polos tanpa foto/tanggal (belum ada Open Graph); tidak ada solusi RSVP untuk tautan yang diteruskan orang tua di grup WhatsApp keluarga besar. | **Momen 5 (Saat link pertama dibagikan ke grup keluarga / teman dekat):** pratinjau kartu WhatsApp muncul di layar penerima — apakah langsung memancing pujian ("undangannya bagus banget!") atau justru pertanyaan bingung ("ini link apa?")? |
| **6. Memantau RSVP, ucapan, & kado** | Mengetahui perkiraan tamu hadir untuk mengunci porsi katering, memoderasi ucapan, dan mengonfirmasi klaim kado. | Mengecek status tamu (dikirim, dibuka, hadir, tidak hadir), membaca simulasi katering dari RSVP, menyembunyikan ucapan yang kurang pantas, dan mengonfirmasi klaim wishlist di `/kado`. | `/dasbor`, `/tamu`, `/anggaran/lanjutan`, `/undangan`, `/kado`. | Senang saat ucapan dan RSVP mulai masuk; cemas bila banyak tamu membuka tetapi tidak mengisi RSVP. | Halaman undangan publik tidak menautkan `/kado`, sehingga pasangan harus menyebarkan tautan wishlist secara terpisah; tidak ada filter cepat "sudah dibuka tapi belum RSVP" untuk tindak lanjut sopan. | **Momen 6 (H-7 kunci jumlah katering):** apakah angka RSVP di Mireva cukup dipercaya untuk memesan porsi katering, atau pasangan terpaksa menebak manual dari chat WhatsApp? |
| **7. Hari H bersama panitia & kru** | Memastikan tamu masuk lancar tanpa antrean panjang, tamu VIP dikenali, dan amplop tercatat rapi. | Membuat link + PIN kru di `/hari-h/crew`, menjalankan mode gladi sebelum acara, mengunduh PDF daftar tamu cadangan di `/hari-h/kesiapan`, lalu memantau dasbor kehadiran secara *realtime* (langsung diperbarui). | `/hari-h`, `/hari-h/crew`, `/hari-h/kesiapan`, `/hari-h/cetak`. | Tegang menjelang pintu dibuka; sangat lega bila check-in berjalan mulus tanpa gangguan sinyal. | Bergantung pada kedisiplinan latihan gladi H-1; tamu yang datang tanpa menyimpan QR tetap butuh pencarian manual cepat oleh kru. | **Momen 7 (30 menit pertama resepsi dibuka):** apakah kru keluarga bisa memindai QR tanpa panik saat sinyal gedung turun? |
| **8. Pasca-acara** | Mengumpulkan foto dari tamu, mengirim ucapan terima kasih personal, dan menghitung biaya bersih pernikahan. | Membagikan QR album (`/u/[slug]/album`), memoderasi foto masuk di `/album`, mengirim ucapan terima kasih via `wa.me` di `/terima-kasih`, lalu mengunduh laporan akhir PDF dan mengarsipkan pernikahan. | `/album`, `/terima-kasih`, `/anggaran/amplop-kado`, `/pengaturan/laporan-akhir`, `/pengaturan`. | Bahagia, lelah, lalu puas melihat rekap keuangan dan kenangan rapi dalam satu berkas. | Halaman undangan tidak menautkan `/album`, sehingga pasangan harus menyiapkan poster QR terpisah atau mengirim tautan baru; pencatatan nominal amplop fisik tetap dilakukan manual setelah acara. | **Momen 8 (H+3 melihat laporan biaya bersih & album):** apakah pasangan merasa Mireva layak direkomendasikan ke teman yang akan menikah (momen NPS)? |

---

## 2. Perjalanan Tamu — Mendalam

Tamu tidak memiliki akun dan tidak perlu login. Mereka mengakses undangan melalui tautan personal (`/u/[slug]?to=[invite_token]`) atau tautan umum (`/u/[slug]`) yang diteruskan lewat WhatsApp.

### Ringkasan Alur End-to-End

1. Menerima pesan WhatsApp & melihat pratinjau tautan
2. Membuka tautan & melewati sampul pembuka (*cover*)
3. Membaca inti acara (siapa, kapan, di mana, kisah, galeri)
4. Mengisi RSVP & menulis ucapan doa
5. Mengirim tanda kasih atau memilih kado (opsional)
6. Menyimpan info acara & QR hingga Hari H
7. Datang & check-in di lokasi acara
8. Pasca-acara (mengunggah foto & menerima ucapan terima kasih)

### Pemetaan Mendalam per Tahap

| Tahap | Tujuan Tamu | Tindakan Nyata | Titik Sentuh (*Touchpoint*) | Emosi (Hipotesis) | Hambatan (*Pain Point*) | Momen Penentu (*Moment of Truth*) |
| --- | --- | --- | --- | --- | --- | --- |
| **1. Menerima pesan di WhatsApp** | Cepat mengenali siapa yang mengundang dan memastikan tautan aman untuk dibuka. | Membaca pesan pengantar WhatsApp dan melihat kartu pratinjau tautan (*link preview*) di chat pribadi atau grup keluarga. | Aplikasi WhatsApp (pesan pribadi atau grup). | Senang bila berasal dari orang dekat; waspada atau acuh bila tautan tampak mencurigakan di grup ramai. | Belum ada metadata Open Graph di `/u/[slug]`, sehingga tautan tampil polos tanpa foto pengantin maupun ringkasan tanggal/kota. Tautan yang diteruskan di grup tidak membawa nama tamu. | **Momen 1 (Melihat kartu link di WhatsApp):** apakah tamu langsung tahu ini undangan pernikahan yang resmi dan meyakinkan, lalu mengetuknya saat itu juga? |
| **2. Memuat halaman & membuka sampul (*cover*)** | Merasa disapa secara personal dan masuk ke suasana acara dengan cepat meski di jaringan seluler lambat. | Menunggu halaman dimuat, melihat nama sendiri di sampul (bila tautan personal), lalu mengetuk tombol "Buka Undangan" atau "Buka tanpa musik". | `/u/[slug]?to=...` (gerbang pembuka di PR #54; di `main` belum ada cover). | Terkesan dan tersenyum bila namanya tertulis benar dengan tampilan rapi; terganggu bila lambat atau bunyi aneh muncul tiba-tiba. | Di `main` belum ada sampul pembuka sama sekali. Di PR #54 sampul sudah ada, tetapi jika musik diaktifkan, mengetuk "Buka Undangan" memutar bunyi gelombang sinus sintetik 8 nada yang terasa seperti demo teknis. | **Momen 2 (Cover terbuka & 3 detik pertama di hero):** apakah tamu merasakan kesan hangat dan premium, atau langsung membisukan suara / menutup tab karena terasa seperti proyek AI? |
| **3. Membaca informasi acara** | Menemukan tanggal, jam sesi yang mengundangnya, lokasi gedung, dan rute peta secepat mungkin. | Menggulir bagian mempelai, hitung mundur, jadwal sesi, alamat, tombol buka peta, kisah, dan galeri foto. | Bagian Hero, Mempelai, Jadwal, Galeri (`/u/[slug]`). | Ingin cepat dan jelas; menikmati foto jika tata letak enak dilihat di layar ponsel kecil. | Tidak ada tombol "Tambahkan ke Kalender" (Google Calendar / berkas `.ics`). Jika pasangan belum bisa mengunggah foto (karena editor minta URL), tamu hanya melihat lingkaran inisial dan tidak ada galeri. Pada `main`, semua bagian berupa kotak seragam tanpa lightbox foto. | **Momen 3 (Mengecek jadwal & lokasi):** apakah dalam kurang dari 15 detik tamu yakin kapan sesi miliknya, di mana gedungnya, dan bisa menyimpannya ke kalender? |
| **4. Mengisi RSVP & menulis ucapan** | Memberi tahu pasangan apakah bisa hadir (berapa orang) dan menitipkan doa tanpa repot. | Memilih hadir/tidak per sesi yang diundang, memilih jumlah orang sesuai kuota, menulis ucapan singkat, lalu menekan kirim. | Formulir `PublicGuestRsvpSlot` dan buku tamu di `/u/[slug]`. | Ingin proses singkat dan pasti tersimpan; senang melihat ucapannya tampil di buku tamu. | Pada PR #54, formulir RSVP belum mengikuti tampilan template dan belum memakai tema kustom pemilik sehingga tampak menempel paksa. Jika tamu membuka tautan umum (`/u/[slug]` tanpa `?to=`) dari grup WhatsApp keluarga, formulir RSVP tidak muncul sama sekali. | **Momen 4 (Menyelesaikan RSVP dalam < 1 menit):** apakah tamu berhasil mengirim RSVP dan langsung merasa lega mendapat konfirmasi jelas? |
| **5. Mengirim tanda kasih / kado (opsional)** | Mengirim amplop digital atau memilih kado dengan cara yang sopan, aman, dan praktis. | Mengetuk tombol "Kirim Tanda Kasih" untuk melihat rekening/QRIS, menyalin nomor rekening sekali ketuk, atau membuka halaman wishlist kado. | Blok Tanda Kasih (`/u/[slug]`) dan `/u/[slug]/kado`. | Menghargai kesopanan (tidak merasa ditodong rekening); butuh salin nomor yang anti salah ketik. | Di `main`, rekening langsung terpampang terbuka tanpa tombol salin (PR #54 sudah memperbaikinya dengan toggle + salin 1 ketuk). Namun di kedua branch, tidak ada tautan dari undangan menuju `/u/[slug]/kado` sehingga wishlist sulit ditemukan tamu. | **Momen 5 (Menyalin rekening atau klaim kado):** apakah prosesnya terasa sopan dan langsung berhasil tanpa salah ketik? |
| **6. Persiapan menuju Hari H** | Menemukan kembali lokasi peta dan kode QR check-in saat sudah dekat hari acara. | Mencari ulang tautan di chat WhatsApp, membuka QR setelah RSVP hadir, atau mengambil tangkapan layar. | `/u/[slug]?to=...` (bagian QR) & PWA cache. | Cemas lupa jadwal atau susah buka link saat sinyal gedung penuh. | Tidak ada tombol "Simpan gambar QR" atau pengingat kalender, sehingga tamu harus mencari pesan WhatsApp lama atau mengambil tangkapan layar manual. | **Momen 6 (H-1 / perjalanan ke gedung):** apakah tamu bisa membuka peta dan QR tanpa kesulitan mencari tautan lama? |
| **7. Hadir & check-in di lokasi** | Masuk ke ruang resepsi dengan cepat, disambut ramah, dan menitipkan amplop/kado dengan lancar. | Menunjukkan QR (atau menyebutkan nama) ke panitia di meja penerima tamu. | Meja penerima tamu (layar QR tamu → HP kru). | Bersemangat menghadiri acara; tidak nyaman jika antrean macet di pintu masuk. | Jika QR belum disimpan dan sinyal venue lemah, tamu perlu menyebutkan nama manual ke kru. | **Momen 7 (Di meja penerima tamu):** apakah proses check-in selesai dalam hitungan detik? |
| **8. Pasca-acara** | Membagikan foto momen acara ke pasangan dan merasa kehadirannya dihargai. | Memindai QR album di venue untuk mengunggah foto (dengan persetujuan privasi UU PDP), lalu menerima pesan ucapan terima kasih lewat WhatsApp. | `/u/[slug]/album`, WhatsApp. | Hangat dan dihargai saat menerima ucapan terima kasih personal dari pengantin. | Tautan `/u/[slug]/album` belum terhubung dari halaman undangan; unggah foto mengandalkan QR terpisah di venue atau pesan susulan. | **Momen 8 (Menerima ucapan terima kasih):** kesan akhir yang baik tentang pasangan dan pengalaman acara secara keseluruhan. |

---

## 3. Ringkasan Perjalanan Peran Pendukung

### 3.1 Panitia dan Keluarga (`collaborator`)

- **Tujuan:** Membantu pasangan mengerjakan bagian tertentu (misalnya daftar tamu keluarga, tugas panitia, seragam, atau jadwal rundown) tanpa melihat data sensitif yang bukan haknya (seperti detail anggaran atau nominal amplop).
- **Alur inti:** Menerima tautan `/gabung/[token]` dari owner → daftar/login dengan email yang sama → melihat modul sesuai izin (`view` atau `edit`) → memperbarui status tugas checklist miliknya sendiri atau mengelola tamu/rundown → mengakses panduan dan PDF daftar tamu menjelang Hari H.
- **Momen penentu & catatan:** Kemudahan bergabung tanpa bingung soal izin akses, dan kejelasan bahwa tugas miliknya sendiri tetap bisa ditandai selesai walau izin modul perencanaan hanya `view` (sudah didukung aturan RLS di `docs/SPEC.md` §5).

### 3.2 Crew Hari H (Panitia Meja Penerima Tamu)

- **Tujuan:** Memeriksa kedatangan ratusan tamu secepat mungkin, mencegah check-in ganda, mengenali tamu VIP, dan mencatat penerimaan amplop/kado tanpa terhambat sinyal gedung yang buruk.
- **Alur inti:** Membuka link kru (`/crew/[token]`) → memasukkan PIN 6 digit & menamai perangkat → berlatih di mode gladi (`/crew/[token]/gladi`) H-1 → mengunduh daftar tamu ke penyimpanan lokal perangkat (IndexedDB) → pada Hari H memindai QR (`/scan`), mencari nama manual (`/cari`), atau mendaftarkan tamu dadakan (`/tamu-baru`) sambil menandai amplop/kado → antrean sinkron otomatis ke server saat sinyal tersedia.
- **Momen penentu & catatan:** Keandalan saat sinyal gedung mati/lambat dan kecepatan hasil pindai (dibangun lewat mekanisme antrean lokal + aturan "yang pertama diterima menang" pada D-007 dan D-008). Risiko terbesar bukan di kode, melainkan bila kru tidak sempat mencoba mode gladi dan lupa mengunduh PDF cadangan sebelum acara.

### 3.3 Admin Internal (`platform_admins`)

- **Tujuan:** Mengelola katalog paket/harga, menyetujui konten template adat hasil reviu narasumber, memantau status transaksi/webhook pembayaran, serta menindaklanjuti insiden atau permintaan hapus data sesuai UU PDP.
- **Alur inti saat ini (Phase 1–3):** Seluruh pekerjaan operasional dilakukan melalui SQL terverifikasi, migrasi, atau runbook (misalnya menyalakan `paywall_enabled`, memperbarui harga di tabel `plans` / `addon_catalog`, memantau `payment_events` dan `audit_logs`). Antarmuka panel `/admin/*` baru dijadwalkan di Phase 4 (`docs/SPEC.md` §3).
- **Momen penentu & catatan:** Keamanan dan auditabilitas perubahan harga/paket serta penanganan insiden pembayaran (sudah terdokumentasi di `docs/runbooks/billing.md`).

### 3.4 Wedding Organizer / WO (Phase 4 — Belum Dimulai)

- **Tujuan:** Mengelola banyak pernikahan klien dari satu akun organisasi, menugaskan tim WO ke masing-masing acara, dan menampilkan identitas merek WO pada undangan klien bila diizinkan paket langganan.
- **Alur inti rencana (`docs/BRIEF.md`, `docs/plan/06-phase-4-scale.md`):** Mendaftar sebagai organisasi WO → berpindah antar-wedding klien di satu dasbor → mengekspor data klien jika langganan berakhir (mode baca-saja sesuai DG-17).
- **Status:** Sengaja belum dibangun dan tidak boleh dimulai sebelum seluruh Gate G0–G3 lulus serta validasi produk dengan pasangan mandiri berhasil.

---

## 4. Tambahan Hasil Telaah (Desember 2026): Persona dan Momen yang Belum Dipetakan

Semua isi bagian ini berstatus **[A] asumsi, belum diriset**, dan menjadi bahan pertanyaan wawancara.

### 4.1 Persona yang belum punya jalur sendiri

| Persona | Mengapa penting | Titik rawan yang perlu diuji |
| --- | --- | --- |
| Tamu senior atau hanya memakai WhatsApp | Kasus paling rawan: webview WhatsApp, musik, QR atau berkas yang tidak bisa diunduh, teks kecil | Apakah bisa membuka, memahami, RSVP, dan menyimpan QR tanpa bantuan? Uji dengan pembesaran font 200 persen |
| Orang tua mempelai (pemberi restu, sering pembayar) | Menentukan daftar tamu dan kerap meminta perubahan | Siapa yang memegang akses edit, bagaimana mereka meninjau undangan sebelum disebar |
| Tamu penerima terusan (bukan penerima asli) | Link `?to=` yang diteruskan memberi orang lain akses RSVP dan QR milik tamu asli | Apa yang terjadi saat link diteruskan ke grup |
| Tamu tanpa ponsel pintar, pendamping (+1), hibrida cetak | Tidak semua tamu bisa memakai undangan digital | Apakah ada jalur cadangan |

### 4.2 Momen yang belum ada di peta

| Momen | Risiko | Status kode |
| --- | --- | --- |
| Pratinjau tautan WhatsApp di-cache | Foto pratinjau tidak berubah setelah undangan diedit | Open Graph belum ada [F] |
| Tautan personal diteruskan ke grup | Orang lain RSVP atas nama tamu, melihat nama dan QR tamu asli | Ada `no-referrer` dan noindex [F], tidak ada peringatan di UI |
| Privasi nama tamu, ucapan publik, anak di bawah umur | Isu UU PDP pada ucapan yang tampil publik | Perlu kebijakan |
| Jaringan lambat atau mode hemat data, webview WhatsApp | Dialog, `inert`, clipboard, audio bisa berbeda di webview lama | Belum diuji di perangkat nyata [F] |
| Perubahan jadwal setelah undangan dikirim | Tamu memegang info lama | Belum ada notifikasi perubahan |
| Mengubah atau membatalkan RSVP, nomor WhatsApp salah | Data kehadiran tidak akurat | Perlu dicek alurnya |
| Bahasa selain Indonesia (daerah, Inggris) | Tamu tidak paham | Hanya `id` [F] |

---

## 5. Dampak Keputusan Wedge Perencanaan (D-036)

Dengan fokus perencanaan, pusat perjalanan pasangan bergeser: tahap perencanaan (anggaran, vendor, daftar tamu, rundown, RSVP, amplop) menjadi **tahap inti yang menentukan retensi dan alasan bayar**, sedangkan pembuatan dan penyebaran undangan menjadi **tahap pendukung** yang menyambung ke data perencanaan. Semua isi di bawah berstatus [Asumsi].

| Tahap pasangan | Peran di wedge perencanaan | Momen penentu yang diuji |
| --- | --- | --- |
| Menyusun anggaran dan membagi biaya antar pihak | Inti | Apakah pasangan melihat sisa anggaran dan bagian tiap pihak dengan jelas dalam sesi pertama |
| Memilih vendor dan membandingkan penawaran | Inti | Apakah perbandingan menggantikan spreadsheet |
| Mengelola tamu dan RSVP, mengunci jumlah katering | Inti, titik temu dengan undangan | Apakah angka RSVP dipercaya untuk memutuskan katering |
| Menyebar undangan | Pendukung | Apakah tautan personal sampai ke tamu dan RSVP kembali ke daftar tamu |
| Hari H: check-in dan amplop | Inti bila gladi lolos | Apakah amplop tercatat tanpa kerja dua kali |
| Laporan akhir | Inti, bukti nilai | Apakah pasangan melihat biaya bersih pernikahan |

Perjalanan tamu tetap penting sebagai **sumber data RSVP yang dipercaya**, bukan lagi sebagai tempat utama menjual produk.
