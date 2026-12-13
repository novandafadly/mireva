# Wedge Perencanaan: Implikasi Keputusan D-036

Dokumen ini menuangkan dampak keputusan pemilik (13 Desember 2026, [D-036](../DECISIONS.md)) bahwa Mireva berfokus pada **perencanaan pernikahan**, dengan undangan digital sebagai fitur pendukung. Semua klaim pasar di sini berstatus **[Hipotesis]** sampai wawancara selesai ([research-plan.md](./research-plan.md)).

## 1. Apa yang dijual

Nilai yang dijanjikan: satu tempat untuk merencanakan dan mengendalikan pernikahan, dari lamaran sampai laporan akhir, dengan data yang saling terhubung (palet moodboard menjadi tema undangan, RSVP mengubah estimasi katering, check-in mencatat amplop ke laporan keuangan). Ini sejalan dengan `BRIEF.md` bagian positioning dan **tidak** menuntut perubahan kode.

| Nilai | Bukti di produk (fakta kode) | Status bukti pengguna |
| --- | --- | --- |
| Anggaran, pembagian biaya antar pihak, arus kas, rekap amplop, laporan biaya bersih | Modul 1.x dan 2.x ada di `main` | [Hipotesis] belum diuji |
| Daftar tamu, RSVP per sesi, estimasi katering dari RSVP | Ada di `main` | [Hipotesis] |
| Check-in Hari H dan mode kru offline | Ada di `main`, gladi G1 belum dijalankan pemilik | [Hipotesis], risiko keandalan |
| Asisten AI dengan persetujuan diff, pemindai struk | Ada di `main`, memakai penyedia palsu tanpa `ANTHROPIC_API_KEY` | Tidak boleh dijual sebelum kunci tersedia |
| Undangan digital dan template | Ada di `main` dan PR #54 | Pendukung, bukan pemicu bayar utama |

## 2. Posisi PR #54 (redesain template)

**Rekomendasi: tetap layak di-merge, tidak perlu diubah arahnya, tetapi turunkan prioritasnya sebagai pintu masuk penjualan.**

- Alasan tetap merge: template adalah wajah publik yang dilihat tamu; kesan generik merusak kepercayaan pada seluruh produk, termasuk bagian perencanaan. PR sudah lulus CI, axe, dan Lighthouse, dan perilaku dasarnya (cover dengan nama tamu, musik hanya dari tombol, statistik RSVP nyata) memperkuat tautan antara undangan dan data perencanaan.
- Yang berubah: PR #54 tidak lagi perlu dibuktikan lewat uji "mana template paling premium" sebelum merge; cukup tinjauan arah visual oleh pemilik. Pekerjaan tambahan pada template (foto, Open Graph, demo beranda) turun dari P0 ke P1 (lihat gaps.md bagian 5).
- Risiko yang tetap ada: template adat (`adat-anggun`) perlu nama netral dan label draf; musik sinus; foto placeholder.
- Keputusan merge tetap milik pemilik.

## 3. Apa yang dijual sebagai premium

Hipotesis kerja, perlu diuji:

- **Alasan bayar utama:** fitur perencanaan lanjutan yang sudah dirancang BRIEF sebagai berbayar: keuangan lanjutan (pembagian biaya, simulasi tamu, arus kas, rekap amplop, laporan akhir), QR check-in, kuota tamu lebih besar, kuota AI lebih besar, album bersama, tanpa watermark.
- **Template premium:** tetap sebagai pelengkap, bukan inti. Pembagian 3 premium vs 2 gratis (`daun-botani`, `senja-terakota`, `adat-anggun`) tetap keputusan terbuka. Pertimbangkan membuat semua template tersedia gratis dengan watermark dan menjadikan watermark sebagai pembeda, agar kesan "template bagus" tidak terkunci di balik paywall pada tahap tanpa pengguna.
- **Yang tetap gratis:** onboarding, checklist, anggaran inti, vendor, moodboard, undangan dengan watermark, tamu sampai batas tertentu (sesuai BRIEF). Gratis harus cukup untuk merasakan nilai perencanaan, tetapi tidak cukup untuk pernikahan besar.

## 4. Dampak ke harga

- Harga Rp149.000 sampai Rp199.000 tidak lagi dibandingkan dengan harga undangan digital murah (puluhan ribu rupiah), tetapi dengan nilai bundel perencanaan. Pembanding yang relevan: aplikasi atau templat perencanaan pernikahan, spreadsheet gratis, dan biaya kesalahan (katering berlebih, amplop tercecer). **Belum ada benchmark pembanding tersebut; harus dikumpulkan sebelum wawancara.**
- Uji 2 sampai 3 titik harga dengan metode Van Westendorp (lihat research-plan.md) dan satu uji nyata (daftar tunggu atau pra-pesan) sebelum harga dikunci. Harga final tetap keputusan pemilik.
- Risiko: pembelian satu kali per pasangan dan musiman; kanal akuisisi dan margin per pernikahan belum dihitung (problem.md bagian D).

## 5. Yang berubah di dokumen lain

| Dokumen | Perubahan |
| --- | --- |
| DECISIONS.md | D-036 baru |
| problem.md | Bagian A menjadi keputusan; masalah perencanaan ditambahkan sebagai Masalah 4 (hipotesis) |
| journeys.md | Tahap inti pasangan bergeser ke perencanaan |
| success-criteria.md | North Star diganti metrik perencanaan (usulan, belum divalidasi) |
| gaps.md | Prioritas disusun ulang (bagian 5) |
| research-plan.md | Hipotesis H7 sampai H9 dan pertanyaan perencanaan (bagian 7) |
| STATUS.md | Langkah berikutnya diperbarui |
