# Prompt untuk Claude Design: semua layout Mireva

Cara pakai: kirim **Bagian 1 (brief induk)** sekali di awal percakapan. Lalu kirim **satu batch per pesan** (Bagian 3), tinjau hasilnya, baru lanjut. Jangan minta semua layar sekaligus: hasil menjadi dangkal dan tidak konsisten.

---

## Bagian 1. Brief induk (kirim pertama, tanpa permintaan layar)

```
Kamu merancang UI untuk Mireva, aplikasi persiapan pernikahan untuk pasangan di Indonesia.
Pemakai: pasangan (owner), keluarga/panitia yang diundang, crew hari H. HP dan laptop sama penting.
Bahasa UI: Indonesia, sapaan "Anda", sopan dan hangat. Semua teks nyata, jangan lorem ipsum.
Uang selalu Rupiah ("Rp 250.000.000", titik ribuan, angka rata kanan, tabular).
Tanggal gaya "14 Maret 2027". Zona waktu WIB.

Ini aplikasi KERJA (mode operasional), bukan landing page. Layar harus terbaca cepat:
nav jelas, kerja per area jelas, status jelas. Kontrol memakai pola standar yang sudah dikenal
(tombol, tab, input, tabel, daftar). Jangan tiru tampilan Katsudoto, Viding, atau aplikasi undangan lain.

SISTEM DESAIN "Pasar Bunga" (wajib dipatuhi):
- Cangkang: hijau daun pekat oklch(0.3 0.07 160) untuk header/sidebar; ground hijau-putih pucat oklch(0.972 0.014 145);
  kartu putih oklch(0.996 0.005 145) dengan garis tipis dan bayangan lembut kehijauan.
- Tombol utama hijau oklch(0.4 0.09 160), teks putih. Satu aksen hangat saja: mawar celosia oklch(0.52 0.21 350),
  hanya untuk hitung mundur dan satu sorotan per layar.
- Delapan "ember" warna untuk mengenali kategori (anggaran, vendor, seragam): marigold, koral, celosia, anggrek,
  delphinium, eucalyptus, pakis, lime. Tiap ember = titik/batang warna penuh + latar tint tipis + teks tinta gelap.
- Status: merah oklch(0.5 0.2 25) untuk melebihi anggaran/terlambat (selalu dengan teks, bukan warna saja), amber untuk peringatan.
- Huruf: Bricolage Grotesque untuk judul dan angka besar (tebal 600-700), Figtree untuk isi (14px) dan label.
  Hanya tiga tingkat: judul halaman 30px, judul seksi 18px, isi 14px.
- Bentuk: radius 12px untuk kontrol, 17px untuk kartu. Target sentuh minimal 44px. Tanpa mode gelap.
- Dilarang: gradien, kaca/blur, hiasan bunga/ilustrasi pernikahan klise, ikon emoji, kartu di dalam kartu,
  garis tebal di satu sisi kartu, ikon+judul+teks dalam deretan kartu sama besar sebagai struktur halaman.
- Ikon: lucide, satu ketebalan garis.

Setiap layar yang kuminta, buat dua frame: HP 390px dan laptop 1280px. Tampilkan juga satu keadaan yang menarik
(kosong, error, melebihi anggaran, atau loading) sebagai frame tambahan. Konfirmasi paham, lalu tunggu permintaan layar.
```

---

## Bagian 2. Saran pola (keputusan yang sebaiknya kamu putuskan dulu)

1. **Navigasi akan tidak muat.** Tab atas sekarang cukup untuk 5 modul. Rencana akhir punya 15+ modul. Minta Claude Design mencoba pola ini:
   - Laptop: sidebar kiri hijau, dikelompokkan per tahap: **Rencana** (dasbor, checklist, rundown), **Uang** (anggaran, pembayaran, vendor), **Tamu & undangan** (tamu, acara, undangan), **Hari H**, **Pengaturan**.
   - HP: bar bawah 4 item (Dasbor, Checklist, Anggaran, Tamu) + "Lainnya" yang membuka daftar semua modul.
   - Ini mengganti tab atas yang sudah dibangun; putuskan setelah melihat hasilnya.
2. **Tiga register visual, jangan dicampur:**
   - App pasangan/panitia: sistem Pasar Bunga di atas.
   - Halaman tamu `/u/[slug]` (undangan): bukan UI aplikasi. Ini "dunia" milik pasangan, 5 template, warna dan huruf bisa diganti. Rancang terpisah (Batch D).
   - Mode crew hari H: HP saja, kontras tinggi, tombol besar, dipakai satu tangan di venue gelap/ramai. Rancang terpisah (Batch E).
3. **Pola layar yang berulang** (minta konsisten): daftar + panel detail (checklist, tamu, vendor), kartu ringkasan dengan satu angka utama (dasbor, anggaran), wizard bertahap (onboarding, impor CSV), tabel padat di laptop yang berubah jadi daftar kartu di HP.
4. **Urutan kerja:** Batch A dan B dulu (sudah ada kodenya, bisa dibandingkan), lalu C, D, E. Fase 2 dan 3 (Batch F) terakhir, karena datanya belum final.

---

## Bagian 3. Prompt per batch (satu per pesan)

### Batch A. Pintu masuk
```
Rancang: (1) halaman depan publik dengan tombol Masuk dan Daftar, satu kalimat nilai, dan tiga baris cara kerja
(bukan tiga kartu ikon); (2) masuk, daftar, lupa sandi (satu kolom, kartu menumpuk di atas header hijau);
(3) wizard buat wedding 5 langkah: nama mempelai, tanggal (pasti atau rentang), kota dan zona waktu, adat
(bisa campuran dua: Jawa, Sunda, Minang, Batak, Bugis, Betawi, Bali, nasional) dan estimasi tamu, total anggaran dan sumber dana;
ada penunjuk langkah, tombol Kembali/Lanjut, dan ringkasan sebelum dibuat. Catatan wajib di langkah adat:
"Isi adat adalah draf. Tinjau bersama keluarga sebelum dipakai."
Keadaan tambahan: daftar wedding kosong dan wedding sudah ada (dua wedding: satu owner, satu panitia).
```

### Batch B. Kerja harian
```
Rancang untuk wedding "Sari & Bima", acara 14 Maret 2027 (112 hari lagi): 
(1) Dasbor: hitung mundur (satu-satunya blok mawar), "Fokus minggu ini" paling atas dengan baris yang bisa diketuk,
progres checklist 19 dari 50, ringkasan anggaran (satu angka utama "Sisa" + batang Terikat terhadap Total),
pembayaran jatuh tempo (3 baris, satu terlambat), status RSVP 84 dari 120 undangan.
(2) Checklist per tahap (12, 9, 6, 3, 1 bulan, H-7, H-1, hari H): tahap selesai terlipat, satu ketukan untuk centang selesai,
detail tugas (catatan, lampiran, penanggung jawab, tenggat) di panel samping laptop / sheet di HP, saringan "Tugas saya".
(3) Rundown hari H per sesi (akad 08.00, resepsi 11.00) dengan durasi, PIC, lokasi; jam templat diberi label "Draf".
(4) Anggaran: kategori sebagai ember warna (Katering, Dekor dan bunga, Busana, Dokumentasi, Venue), estimasi vs realisasi vs terikat,
Katering melebihi anggaran Rp 4.200.000 (tampilkan keadaan ini jelas), dua kolom kartu di laptop.
(5) Pembayaran vendor: DP, termin, pelunasan, jatuh tempo, status, ditandai per ember.
```

### Batch C. Orang dan akses
```
Rancang: (1) Daftar tamu 120 orang: tabel padat di laptop, daftar di HP; kolom nama, grup, sesi, pihak (pria/wanita),
kategori (VIP/keluarga/reguler), pax, status (belum dikirim, dikirim, dibuka, hadir, tidak hadir); saringan, pencarian, kuota per pihak dengan peringatan terlampaui;
(2) Impor CSV 3 langkah: unggah, petakan kolom, tinjau duplikat dan galat; (3) Sesi acara (akad, resepsi, resepsi sesi 2) dengan kuota;
(4) Anggota dan izin: owner, panitia dengan izin per modul (tanpa akses/lihat/edit) dan undangan yang menunggu;
(5) Halaman terima undangan /gabung/[token] yang menyebut nama wedding, pengundang, dan peran yang ditawarkan.
```

### Batch D. Undangan digital (register terpisah)
```
Ini BUKAN UI aplikasi; ini halaman milik pasangan untuk tamu, nuansa pernikahan Indonesia, orisinal.
Rancang 3 dari 5 template berbeda jelas (bukan satu tata letak dengan warna beda), masing-masing 390px (tamu membuka dari WhatsApp di HP):
cover dengan nama tamu ("Kepada Yth. Bapak Hendra"), mempelai dan orang tua, ayat/kutipan, acara per sesi dengan tombol Peta dan Tambah ke kalender,
hitung mundur, galeri, RSVP (hadir/tidak, jumlah orang dibatasi kuota, ucapan), amplop digital (hanya info rekening/gambar QRIS, tanpa pembayaran),
penutup. Lalu rancang sisi pasangan dalam sistem Pasar Bunga: pilih template, isi konten, atur urutan dan visibilitas bagian, pratinjau draf,
dan halaman kirim: daftar tamu dengan tombol wa.me per tamu dan template pesan yang bisa diedit.
```

### Batch E. Hari H (HP saja, kontras tinggi)
```
Rancang mode crew: (1) masuk dengan PIN dan beri nama perangkat; (2) scan QR layar penuh dengan hasil besar: nama, grup, sesi,
sisa kuota pax, catatan VIP, tombol Check-in 56px; keadaan sudah check-in (ganda ditolak), jaringan putus (antrean lokal "3 menunggu sinkron"),
(3) cari nama manual, (4) tamu dadakan, (5) mode gladi dengan spanduk jelas bahwa data tidak tersimpan.
Lalu dasbor realtime pasangan di laptop: RSVP vs hadir, per sesi, per grup, per pihak, tamu terakhir check-in, dan halaman kelola crew (link, PIN, perangkat, cabut).
Kontras tinggi, huruf lebih besar dari aplikasi biasa; dipakai satu tangan di venue ramai.
```

### Batch F. Fase 2 dan 3 (belakangan)
```
Rancang dengan pola yang sama: pembagian biaya per pihak (keluarga pria, wanita, pasangan, patungan) dengan saldo,
simulasi jumlah tamu (geser jumlah tamu, item per-orang dihitung ulang), arus kas per bulan sampai hari H, tabungan nikah,
rekap amplop dan kado, laporan akhir (ekspor Excel/PDF), vendor (daftar, detail, bandingkan penawaran berdampingan), wishlist kado (barang, patungan, dana tujuan, progres klaim vs terkonfirmasi).
```

---

## Setelah hasilnya jadi

Bawa kembali: tangkapan layar tiap frame (HP dan laptop) atau tautan. Saya terapkan ke kode lewat token dan komponen yang ada; pola baru yang tidak punya komponen dicatat dulu sebagai "gap note" sebelum dibangun.
