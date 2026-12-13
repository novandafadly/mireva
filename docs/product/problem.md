# Pernyataan Masalah (Problem Statement) — Mireva

Dokumen ini memetakan masalah nyata yang dialami calon pengantin dan tamu undangan di Indonesia terkait undangan pernikahan digital. Fokus dokumen ini adalah memahami akar masalah sebelum menyepakati solusi desain atau fitur baru.

Latar belakang penulisan dokumen ini adalah temuan pemilik produk bahwa template undangan Mireva masih terasa generik seperti buatan kecerdasan buatan (AI) dan pengalaman pengguna (UI/UX — tampilan antarmuka dan alur pemakaian) masih kurang meyakinkan, padahal undangan digital merupakan wajah utama yang dilihat publik sekaligus pendorong utama orang mau membayar.

> **Status bukti (telaah Desember 2026):** Belum ada satu pun data primer dari pengguna. Penilaian "template terasa AI" adalah penilaian pemilik, bukan hasil uji ke pasangan atau tamu. Bagian "Dampaknya" pada Masalah 1 sampai 3 adalah **[Hipotesis]**, kecuali yang jelas menyebut kode atau dokumen repo. Detail temuan ada di [review-2026-12.md](./review-2026-12.md).
>
> **Cara membaca dokumen ini:** Semua pernyataan dipisahkan secara tegas menjadi **Fakta** (terverifikasi di kode, dokumen repo, atau umpan balik pemilik), **Asumsi** (dugaan kerja berdasarkan kebiasaan umum di Indonesia yang belum diuji langsung), dan **Hipotesis** (pernyataan sebab-akibat yang harus diuji lewat wawancara di [research-plan.md](./research-plan.md)). Dokumen ini sengaja tidak mencantumkan angka riset pasar yang tidak memiliki sumber primer.

---

## Ringkasan Masalah Inti

Mireva memiliki fondasi perencanaan pernikahan yang luas (checklist, anggaran, vendor, tamu, check-in hari H, album, hingga laporan akhir). Namun, nilai jual yang pertama kali dilihat pasangan dan ratusan tamu mereka adalah **halaman undangan digital**. Saat undangan terasa kaku, sulit diisi, atau tampak seperti halaman demo, pasangan kehilangan rasa bangga untuk membagikannya — sehingga keunggulan modul perencanaan lain tidak pernah sempat memicu pembelian paket berbayar.

---

## Masalah 1: Pasangan Saat Membuat dan Menyebarkan Undangan

### Siapa yang mengalami

Calon pengantin di Indonesia yang mengelola persiapan pernikahan secara mandiri (*self-serve*, tanpa tim penuh dari penyedia undangan), sering kali dibantu orang tua atau saudara saat menyusun daftar tamu dan menyebarkan tautan ke grup keluarga besar.

### Kapan terjadi

Masalah muncul pada dua titik kritis menjelang acara:

1. **H-60 hingga H-21 (tahap penyusunan):** saat pasangan mulai memilih template, memasukkan foto pra-nikah (*prewedding*), mengatur informasi sesi acara (akad atau pemberkatan dan resepsi), serta memeriksa pratinjau bersama orang tua sebelum diumumkan.
2. **H-21 hingga H-3 (tahap penyebaran):** saat pasangan dan orang tua membagikan ratusan tautan undangan melalui WhatsApp, baik pesan pribadi satu per satu maupun diteruskan ke grup keluarga, kantor, dan alumni.

### Pernyataan masalah

Pasangan membutuhkan undangan digital yang dapat dibuat cepat dari ponsel, terasa pantas mewakili wibawa kedua keluarga, dan mudah dibagikan lewat WhatsApp tanpa kesalahan nama tamu atau kebocoran sesi acara. Namun dalam praktiknya, pasangan menghadapi tiga gesekan besar:

1. **Rasa malu atau kurang percaya diri terhadap tampilan hasil akhir:** pasangan takut undangan terlihat "murahan", seragam seperti template massal, atau tampak seperti halaman buatan mesin yang kaku saat dibuka oleh keluarga senior, rekan kerja, atau atasan.
2. **Hambatan teknis saat mengisi konten visual:** di Mireva saat ini, pasangan tidak dapat mengunggah foto langsung dari galeri ponsel di editor undangan; mereka harus menempelkan alamat tautan gambar (URL) satu per satu untuk foto sampul, foto galeri, foto mempelai (di draf PR #54), dan gambar QRIS. Selain itu, perubahan tidak terlihat langsung berdampingan (*live preview*), dan pasangan tidak bisa mencoba pratinjau template premium yang terkunci dengan data mereka sendiri sebelum membayar.
3. **Beban penyebaran ke ratusan tamu dan benturan kebiasaan grup WhatsApp:** menyalin atau menekan tombol kirim WhatsApp satu per satu untuk 200 hingga 500 tamu tanpa penyaring status atau progres pengiriman sangat melelahkan. Di sisi lain, orang tua hampir selalu meminta satu tautan umum untuk diteruskan ke grup WhatsApp keluarga besar, padahal tautan umum tanpa kode tamu pribadi (`?to=`) di Mireva saat ini tidak menampilkan nama tamu maupun formulir konfirmasi kehadiran (RSVP — *Répondez s'il vous plaît*, balasan konfirmasi datang atau tidak).

### Dampaknya (semua butir di bawah berstatus [Hipotesis] sampai diuji)

- **Dampak emosional dan sosial:** pasangan menunda publikasi undangan karena terus merasa "belum layak dikirim", atau akhirnya beralih ke penyedia lain agar tidak mendapat komentar negatif dari keluarga.
- **Dampak waktu dan tenaga:** waktu pasangan tersita untuk mengutak-atik foto, menyunting teks pengantar WhatsApp berulang kali, dan memeriksa manual siapa yang sudah dikirimi dan siapa yang belum.
- **Dampak operasional hari acara:** jika pasangan menyerah memakai tautan pribadi dan menyebarkan tautan umum ke grup WhatsApp, data RSVP per sesi menjadi tidak lengkap sehingga perkiraan jumlah katering, kursi, dan suvenir meleset.

### Cara mereka mengatasinya sekarang (alternatif yang dipakai saat ini)

| Alternatif | Alasan dipilih | Kelemahan yang dirasakan pasangan |
| --- | --- | --- |
| **Kompetitor undangan digital Indonesia** (seperti Katsudoto, Viding, atau penyedia mandiri sejenis yang disebut di `docs/BRIEF.md`) | Katalog tema sangat banyak, tampilan terasa "niat" dengan sampul pembuka dan musik asli, serta pratinjau contoh mudah dilihat sebelum mendaftar. | Fitur perencanaan dan keuangan pernikahan tidak terhubung utuh dari lamaran hingga laporan akhir (fakta posisi di `docs/BRIEF.md`), serta biaya tambahan sering muncul untuk fitur buku tamu atau jumlah tamu besar (asumsi). |
| **Jasa desain undangan lepas di lokapasar (*marketplace*) atau Instagram** | Pasangan cukup mengirim foto dan teks lewat chat, lalu penjual yang mengatur tata letak sampai rapi dengan harga terjangkau (asumsi). | Setiap revisi kecil (jam berubah, salah ketik gelar orang tua, tambah sesi) harus menunggu balasan penjual; tidak ada dasbor RSVP yang terhubung ke anggaran atau check-in hari H (asumsi). |
| **Canva (gambar, video pendek, atau PDF statis)** | Bebas mengatur desain sendiri dengan ribuan contoh siap pakai dan gratis untuk kebutuhan dasar (asumsi). | Tidak ada tautan personal per tamu, tidak ada RSVP otomatis, alamat peta tidak langsung terhubung dalam satu alur, dan hasil gambar sering pecah saat dikompresi oleh WhatsApp (asumsi). |
| **Undangan cetak fisik** | Masih dianggap paling sopan dan wajib oleh sebagian keluarga besar atau tamu senior di Indonesia (asumsi). | Biaya cetak dan ongkos kirim mahal untuk ratusan tamu, tidak praktis untuk teman luar kota, dan sama sekali tidak mencatat konfirmasi kehadiran secara otomatis (asumsi). Banyak pasangan akhirnya memakai kombinasi cetak untuk tamu senior dan digital untuk teman sebaya (asumsi). |

---

## Masalah 2: Tamu Saat Menerima dan Membuka Undangan Lewat WhatsApp

### Siapa yang mengalami

Tamu undangan pernikahan di Indonesia yang beragam usia dan kemampuan digitalnya: mulai dari teman sebaya yang membuka tautan sambil bekerja di ponsel layar kecil, hingga paman, bibi, atau kolega orang tua yang menerima tautan terusan di grup WhatsApp dengan sinyal seluler tidak selalu stabil.

### Kapan terjadi

Masalah terjadi dalam rentang waktu singkat yang sangat menentukan:

1. **Detik 0–5 di ruang obrolan WhatsApp:** saat pesan masuk dan tamu melihat teks pengantar beserta kotak pratinjau tautan (*link preview*).
2. **Detik 5–30 setelah tautan diketuk:** saat halaman dimuat di peramban bawaan WhatsApp atau Chrome mobile, menampilkan halaman sampul (*cover*), lalu tamu menggulir untuk mencari informasi penting (siapa yang menikah, kapan, di mana).
3. **Menit 1–3 dan menjelang Hari H:** saat tamu mengisi RSVP, ingin menyimpan jadwal atau kode QR check-in, atau mencari tombol kirim tanda kasih.

### Pernyataan masalah

Tamu membuka tautan undangan di sela kesibukan dengan perhatian terbatas. Mereka ingin segera merasa dihargai (melihat namanya disebut dengan benar), memahami informasi inti acara dalam hitungan detik, dan menyelesaikan RSVP atau kirim ucapan tanpa bingung. Namun tamu sering mengalami empat hambatan:

1. **Pratinjau tautan WhatsApp yang hambar dan tidak meyakinkan:** di Mireva saat ini, halaman undangan publik (`/u/[slug]`) belum menyertakan metadata Open Graph (kode khusus yang dibaca WhatsApp untuk menampilkan foto sampul, judul, dan ringkasan tanggal acara pada kartu pratinjau tautan). Akibatnya, tautan tampil polos tanpa foto pasangan sehingga rentan diabaikan atau dicurigai sebagai tautan spam di grup WhatsApp.
2. **Kesan pembuka yang kaku atau janggal:** pada kode di branch `main`, undangan langsung membuka tumpukan kartu seragam tanpa sampul pembuka, tanpa hitung mundur, dan tanpa tombol salin nomor rekening. Pada draf PR #54, sampul pembuka sudah hadir, tetapi jika pasangan mengaktifkan musik latar, suara yang keluar saat tamu menekan "Buka Undangan" masih berupa bunyi gelombang sinus sintetik 8 nada dari Web Audio API (`src/invitation/music-player.tsx`), bukan rekaman musik sungguhan — suara seperti ini langsung terasa buatan mesin dan mengganggu.
3. **Informasi penting dan tindakan lanjutan terasa terputus:** tamu yang sudah membaca jadwal acara tidak menemukan tombol "Tambahkan ke Kalender" (padahal tercantum di `docs/BRIEF.md`), tidak melihat tautan menuju daftar kado (*wishlist*) atau album foto bersama dari dalam halaman undangan, dan setelah mengisi RSVP hadir tidak memiliki tombol cepat untuk menyimpan gambar QR ke galeri ponsel sebagai bekal saat sinyal venue buruk.
4. **Ketidakselarasan visual di bagian paling penting (RSVP):** bahkan pada draf redesign PR #54, kotak formulir RSVP masih memakai gaya kartu generik lama dan tidak mengikuti warna tema kustom pemilik, sehingga suasana visual halaman tiba-tiba "patah" tepat ketika tamu diminta bertindak.

### Dampaknya (semua butir di bawah berstatus [Hipotesis] sampai diuji)

- **Tautan tidak dibuka atau segera ditutup:** tamu yang tidak langsung menangkap siapa pengantinnya atau merasa tampilan undangan terasa aneh cenderung menutup halaman dalam beberapa detik.
- **RSVP tidak diisi:** tamu membaca jadwal lalu membalas "InsyaAllah datang" lewat chat WhatsApp biasa alih-alih mengisi formulir, sehingga data kehadiran di dasbor pasangan tidak akurat.
- **Kebingungan di Hari H:** tamu lupa jam sesi yang benar, kesulitan mencari kembali alamat peta atau kode QR di tumpukan pesan WhatsApp lama, dan antrean di meja penerima tamu melambat.

### Cara mereka mengatasinya sekarang (alternatif yang dipakai saat ini)

- **Menangkap layar (*screenshot*) jadwal dan QR:** tamu mengambil tangkapan layar secara manual karena tidak ada tombol simpan kalender atau simpan QR.
- **Membalas langsung lewat chat WhatsApp:** tamu mengabaikan formulir RSVP yang dianggap panjang atau membingungkan, lalu menulis balasan singkat ke pengirim pesan atau grup keluarga (asumsi).
- **Bertanya ulang ke teman atau orang tua:** saat pratinjau tautan tidak jelas atau halaman terasa berat di sinyal lambat, tamu memilih bertanya langsung "jam berapa dan gedungnya di mana?" di grup WhatsApp (asumsi).

---

## Masalah 3: Alasan Orang Mau Membayar Template Premium

### Siapa yang mengalami

Pasangan (khususnya pengambil keputusan utama undangan dan anggaran pernikahan) yang sudah mencoba paket gratis atau membandingkan Mireva dengan penyedia undangan digital berbayar lainnya.

### Kapan terjadi

Pada momen evaluasi nilai sebelum menyebarkan undangan secara luas: saat pasangan membandingkan hasil undangan gratis (yang memiliki watermark/tanda merek platform dan pilihan template terbatas) dengan paket berbayar sekali bayar per pernikahan (baseline rencana Rp149.000–Rp199.000 di `docs/runbooks/go-live-g3.md`).

### Pernyataan masalah

Membeli paket berbayar untuk pernikahan bukan sekadar keputusan fitur teknis, melainkan keputusan **gengsi sosial, ketenangan pikiran, dan rasa pantas untuk acara sekali seumur hidup**. Pasangan bersedia membayar hanya jika mereka merasakan perbedaan kualitas yang kasat mata antara versi gratis dan versi premium.

Di Mireva saat ini, alasan membayar tersebut melemah karena tiga hal:

1. **Perbedaan visual antara template gratis dan premium belum meyakinkan di `main` (dan belum dibuktikan ke pengguna di PR #54):** di `main`, 3 template premium (`daun-botani`, `senja-terakota`, `adat-anggun`) memakai tata letak kartu yang persis sama dengan 2 template gratis (`kertas-klasik`, `minimalis-modern`), hanya beda warna. Draf PR #54 memperbaiki struktur tata letak tiap template, tetapi empat dari lima template belum diverifikasi tangkapan layarnya dan belum pernah diuji ke pasangan nyata untuk memastikan mana yang benar-benar terasa "layak bayar".
2. **Pasangan tidak bisa melihat hasil undangannya sendiri dalam template premium sebelum membayar:** di editor undangan (`src/features/invitation/owner-forms.tsx`), tombol template premium hanya dinonaktifkan (*disabled*) saat paket gratis aktif — tidak ada pratinjau contoh, tidak ada mode coba lihat dengan nama mempelai sendiri, dan tidak ada ajakan upgrade yang menjelaskan manfaatnya tepat di titik tersebut.
3. **Nilai jual utama tidak tampil di halaman depan:** halaman utama Mireva (`/`) saat ini hanya menampilkan kartu contoh hitung mundur dan checklist perencanaan (bahkan menyebut "Pilih desain undangan cetak" di daftar contoh!), tanpa memamerkan satu pun template undangan digital dan tanpa tautan ke halaman `/harga`. Pasangan yang datang mencari undangan digital premium tidak melihat bukti kualitas visual sejak awal.

### Dampaknya (semua butir di bawah berstatus [Hipotesis] sampai diuji)

- **Tingkat konversi gratis ke berbayar berisiko rendah:** meski fitur perencanaan, keuangan, dan check-in Hari H sudah lengkap, pasangan tetap ragu membayar Rp149.000–Rp199.000 jika wajah utama yang dilihat ratusan tamu (undangan digital) belum terasa lebih baik dari penyedia spesialis undangan seharga setara.
- **Risiko salah pasang harga atau salah membagi paket:** tanpa validasi alasan membayar, pembagian 3 template premium versus 2 gratis dan batas paket gratis (100 tamu, 2 sesi, dengan watermark) berisiko terlalu longgar (orang tidak perlu bayar) atau terlalu sempit sebelum merasakan manfaat (orang langsung pergi).

### Cara mereka mengatasinya sekarang (alternatif yang dipakai saat ini)

- **Membeli paket undangan digital di kompetitor (sekali bayar) dan memakai Google Sheets untuk anggaran/tamu:** pasangan rela memisah alat karena mereka menganggap tampilan undangan adalah hal yang dilihat publik, sedangkan spreadsheet cukup untuk internal (asumsi).
- **Tetap di paket gratis dengan watermark atau memakai Canva:** dilakukan oleh pasangan beranggaran ketat jika selisih kualitas versi berbayar tidak terasa cukup mencolok dibandingkan versi gratis (asumsi).

---

## Pemisahan Tegas: Fakta, Asumsi, dan Hipotesis

Tabel berikut menjaga tim agar tidak menganggap dugaan sebagai fakta sebelum validasi lapangan dilakukan.

### Fakta (Terverifikasi dari Kode, Dokumen Repo, dan Masukan Pemilik)

1. Pemilik produk menilai template undangan saat ini terasa "terlalu AI" dan UI/UX-nya masih kurang, sementara template adalah nilai jual utama (arahan discovery ini).
2. Pada branch `main`, kelima template (`kertas-klasik`, `daun-botani`, `senja-terakota`, `minimalis-modern`, `adat-anggun`) dirender oleh satu komponen kartu bertumpuk yang identik (`src/invitation/invitation-view.tsx`) dengan satu ornamen SVG yang sama; pembedanya hanya palet warna dan kelas font.
3. Pada draf PR #54 (`claude/template-prototype-1797089518`), kelima template sudah dipisah menjadi tata letak, pasangan font, dan ornamen SVG masing-masing, lengkap dengan sampul pembuka (`InvitationGate`), hitung mundur, tanda kasih tersembunyi + salin nomor, buku tamu berhalaman + statistik RSVP nyata, serta lightbox galeri. Namun, tangkapan layar verifikasi visual baru tersedia untuk `daun-botani`; empat template lainnya dicatat belum diverifikasi visual.
4. Editor undangan (`src/features/invitation/owner-forms.tsx`) belum memiliki fitur unggah berkas foto langsung (padahal bucket Storage `invitation-media` sudah ada di migrasi `20261201000500_invitations_and_rsvp.sql`); pengguna harus menempelkan URL gambar mentah untuk sampul, foto mempelai, galeri, dan QRIS.
5. Pemutar musik bawaan (`src/invitation/music-player.tsx`) memakai osilator gelombang sinus Web Audio API 8 nada, bukan berkas audio instrumen sungguhan.
6. Halaman undangan publik (`src/app/u/[slug]/page.tsx`) belum mengeluarkan tag Open Graph (`og:title`, `og:description`, `og:image`) untuk pratinjau tautan di WhatsApp.
7. Halaman undangan publik belum memiliki tombol "Tambahkan ke Kalender", belum menautkan halaman Wishlist Kado (`/u/[slug]/kado`) maupun Album Bersama (`/u/[slug]/album`), dan belum memiliki tombol simpan gambar QR setelah RSVP hadir.
8. Formulir RSVP (`src/invitation/rsvp-client.tsx`) pada PR #54 belum mengikuti tema kustom (`applyThemeOverride`) maupun tata bahasa visual tiap template.
9. Halaman utama (`/`) belum memamerkan galeri template undangan dan belum memiliki tautan navigasi ke `/harga`.
10. Paywall saat ini mati secara bawaan (`paywall_enabled = false`), harga paket berbayar masih placeholder Rp149.000 (`supabase/migrations/20261203000200_billing_and_paywall.sql`), dan pembagian 3 template premium vs 2 gratis menunggu konfirmasi pemilik (`docs/runbooks/go-live-g3.md`).

### Asumsi (Dugaan Kerja — Belum Terbukti dengan Data Primer)

1. Mayoritas penyebaran undangan digital di Indonesia berlangsung lewat WhatsApp, baik pesan pribadi maupun penerusan (*forward*) di grup keluarga, kantor, dan komunitas.
2. Pasangan dan orang tua sangat peduli pada kesan pertama undangan di layar ponsel (pratinjau link WhatsApp dan layar sampul) karena dianggap mencerminkan keseriusan keluarga.
3. Pasangan yang tidak terbiasa dengan hal teknis akan gagal atau berhenti mengisi foto jika diminta menempelkan URL gambar eksternal alih-alih mengunggah dari galeri ponsel.
4. Sebagian besar tamu lebih suka menyelesaikan RSVP dalam waktu kurang dari satu menit tanpa membuat akun, dan akan beralih membalas via chat biasa jika formulir terasa merepotkan.
5. Pendorong utama pembelian paket berbayar di pasar Indonesia adalah kombinasi hilangnya watermark, tampilan template premium yang meyakinkan, dan kuota tamu di atas 100 orang (bukan fitur AI semata).
6. Rentang harga baseline Rp149.000–Rp199.000 sekali bayar per pernikahan dianggap wajar jika kualitas visual undangan setara atau lebih baik daripada penyedia undangan digital spesialis.

### Hipotesis yang Perlu Divalidasi (Uji Lewat `research-plan.md`)

- **H1 (Kesan visual & "anti-AI"):** Jika kelima template PR #54 dipasangkan dengan foto nyata (atau diunggah langsung dari galeri) dan audio instrumen sungguhan (atau senyap secara bawaan tanpa bunyi sintetik), minimal 4 dari 5 pasangan uji menilai template tersebut "layak dikirim ke keluarga besar dan atasan" serta tidak lagi menyebutnya "terasa buatan AI".
- **H2 (Kesediaan membayar):** Jika pasangan dapat mencoba pratinjau template premium memakai nama dan foto mereka sendiri (dengan penanda pratinjau sebelum publikasi), mereka lebih bersedia membayar paket Rp149.000–Rp199.000 daripada saat tombol template premium hanya dikunci tanpa bisa dilihat.
- **H3 (Faktor pemicu upgrade terkuat):** Menghilangkan watermark + membuka template premium + kuota tamu > 100 orang merupakan pemicu bayar yang lebih kuat dibandingkan fitur perencanaan lanjutan atau asisten AI; namun bundling perencanaan + undangan tetap menjadi pembeda untuk memilih Mireva dibanding kompetitor.
- **H4 (Kepercayaan di WhatsApp):** Menampilkan pratinjau Open Graph yang rapi (foto mempelai, nama, dan tanggal acara) meningkatkan kemungkinan tamu mengetuk tautan undangan di ruang obrolan WhatsApp dibandingkan tautan polos.
- **H5 (Alur grup WhatsApp keluarga):** Sebagian besar pasangan tetap membutuhkan cara membagikan undangan ke grup WhatsApp (keluarga besar atau alumni) dengan opsi tamu mengisi nama dan RSVP sendiri, selain tautan personal 1-per-1 (`?to=`).
- **H6 (Tanda kasih tersembunyi):** Menyembunyikan nomor rekening di balik tombol "Kirim Tanda Kasih" (seperti di PR #54) dinilai lebih sopan oleh tamu dan orang tua dibandingkan memajang nomor rekening secara terbuka di halaman utama.

---

## Tambahan Hasil Telaah (Desember 2026)

Bagian ini memuat hal yang belum tercakup di versi awal. Sumber dan alasan lengkap ada di [review-2026-12.md](./review-2026-12.md).

### A. Keputusan wedge: perencanaan (D-036, 13 Desember 2026)

Dua dokumen sebelumnya menunjuk pembeda berbeda (`BRIEF.md`: perencanaan dan keuangan; dokumen ini: undangan). Pemilik memutuskan **fokus perencanaan, undangan sebagai fitur pendukung** ([D-036](../DECISIONS.md), implikasi di [wedge-perencanaan.md](./wedge-perencanaan.md)). Akibatnya Masalah 3 di atas (alasan membayar template premium) tidak lagi menjadi tesis utama: undangan menjadi pendukung dan alasan membayar utama diduga ada di perencanaan lanjutan. Keputusan ini adalah **hipotesis kerja**, bukan hasil data pengguna.

### A2. Masalah 4 (hipotesis): pasangan mengelola perencanaan pernikahan di banyak tempat

| Unsur | Isi | Status |
| --- | --- | --- |
| Siapa | Calon pengantin dan keluarga inti yang mengurus anggaran, vendor, tamu, dan rundown sendiri tanpa WO | [Asumsi] |
| Kapan | Berbulan-bulan sebelum acara: menyusun anggaran, membandingkan vendor, mengunci jumlah tamu untuk katering, mencatat pembayaran bertahap; saat acara: mencatat amplop dan kehadiran | [Asumsi] |
| Masalah | Data tersebar (chat, spreadsheet, catatan), sulit tahu sisa anggaran dan siapa menanggung apa, jumlah tamu hadir tidak pasti saat harus mengunci katering, amplop tercecer | [Hipotesis] |
| Dampak | Biaya membengkak, konflik antar pihak keluarga, kesalahan hitung katering, stres | [Hipotesis] |
| Cara sekarang | Spreadsheet, aplikasi catatan, grup WhatsApp, buku catatan, WO berbayar | [Asumsi] |
| Yang harus dibuktikan | Apakah pasangan merasakan ini cukup berat untuk membayar solusi bundel; fitur mana yang paling dihargai | Diuji di research-plan.md bagian 7 |

### B. Pemisahan "gap produk" dan "masalah pengguna"

Sebagian besar Masalah 2 (tamu) bertumpu pada fitur yang belum ada di kode (Open Graph, kalender, tautan kado). Itu adalah **gap produk yang terverifikasi di kode**, bukan bukti bahwa tamu mengalami masalah tersebut. Bukti masalah pengguna baru ada setelah wawancara pada [research-plan.md](./research-plan.md).

### C. Benchmark harga pesaing (belum terverifikasi, ambil ulang sebelum dipakai)

Hasil pencarian web standar pada Desember 2026, seluruhnya dari sumber sekunder atau promosi. **Wajib dicek ulang ke situs resmi dan dicatat tanggal ambilnya sebelum wawancara.**

| Pesaing | Harga yang ditemukan | Sumber | Status |
| --- | --- | --- | --- |
| Sebarundangan.id (Premium) | Rp49.000 | cermati.com (artikel "10 situs membuat undangan pernikahan gratis"), idntimes.com | Belum terverifikasi |
| Invitee.site | Rp75.000 sampai Rp200.000 | pencarian web | Belum terverifikasi |
| Reseller INVI | Rp99.000 per klien | pencarian web | Belum terverifikasi |
| Template di marketplace (Tokopedia) | mulai sekitar Rp20.000 | tokopedia.com/find/undangan-pernikahan-digital | Belum terverifikasi |
| Viding, Katsudoto | tidak ditemukan halaman harga resmi | n/a | Tidak terverifikasi |

Implikasi sementara: harga placeholder Rp149.000 sampai Rp199.000 berada di atas banyak pesaing dan hanya bisa dibenarkan lewat bundel (perencanaan, keuangan, check-in, album), bukan lewat undangan saja. Harga dan pembagian 3 premium vs 2 gratis adalah **keputusan terbuka**, bukan fakta.

### D. Akuisisi dan unit economics (belum ada)

Belum ada jawaban tertulis untuk: bagaimana pasangan menemukan Mireva (pesaing kuat di SEO, marketplace, reseller, dan rekomendasi vendor seperti WO dan fotografer), berapa biaya akuisisi maksimal yang masih menyisakan margin dari harga per pernikahan, dan berapa biaya variabel per pernikahan (token AI, penyimpanan album, biaya Midtrans). **Tindakan:** isi tabel hipotesis kanal dan margin sebelum beta diperluas melebihi 5 pernikahan.

### E. Risiko yang belum tertulis

| Risiko | Mitigasi yang disarankan | Pemilik |
| --- | --- | --- |
| Pembelian sekali per pasangan, pendapatan berhenti setelah acara, ada musiman | Tentukan kanal berulang (WO, vendor) dan jangan memproyeksikan retensi | Pemilik |
| Kepercayaan: pasangan menaruh data tamu dan catatan amplop di produk tanpa merek dan ulasan | Transparansi data (UU PDP), beta diawasi, kasus nyata dengan izin | Pemilik |
| Keandalan Hari H tanpa tim venue (self-service) bertabrakan dengan klaim check-in QR | Gladi G1 wajib sebelum menjual check-in | Pemilik |
| Tidak ada rencana dukungan (support) lewat WhatsApp | Tentukan jam dan batas dukungan beta | Pemilik |
| Template adat generik menyamakan banyak budaya dan memuat motif bermakna | Lihat bagian F | Pemilik dan peninjau adat |

### F. Risiko budaya template `adat-anggun`

Satu template berlabel "adat" menyamakan banyak tradisi (Jawa, Sunda, Minang, Batak, Bugis, Bali). Motif seperti parang atau kawung punya aturan pemakaian pada acara tertentu, dan ulos atau songket diklaim komunitas tertentu. Ornamen di template ini adalah geometri orisinal, bukan tiruan motif asli, tetapi labelnya tetap bisa terbaca keliru. Saran: beri nama netral (misalnya "Nusantara Klasik"), jangan klaim adat tertentu, jadikan salam dan ayat dapat diganti atau dimatikan (tidak semua pasangan Muslim, dan teks suci tidak boleh salah ketik), dan hanya buat template per adat setelah ditinjau penutur adat (D-023).
