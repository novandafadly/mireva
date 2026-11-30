# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Pasangan di Indonesia yang menyiapkan pernikahan sendiri (self-serve), dua akun berbagi satu wedding. Mereka bekerja di HP dan laptop dengan bobot setara: HP untuk cek cepat, centang tugas, dan hari H; laptop untuk kerja panjang seperti anggaran dan daftar tamu. Pemakai lain: keluarga atau panitia yang diundang dengan izin per modul, crew hari H (HP, hanya mode check-in), dan tamu tanpa login lewat link unik.

## Product Purpose

Mireva membawa pasangan dari "baru lamaran" sampai "laporan akhir setelah acara" dalam satu alur: onboarding, checklist, rundown, anggaran dan pembayaran vendor, tamu, undangan digital, RSVP, check-in hari H, dan laporan. Berhasil bila pasangan tahu apa yang harus dikerjakan minggu ini, uangnya terkendali, dan hari H berjalan tanpa tim dari platform.

## Positioning

Kompetitor kuat di undangan digital dan buku tamu. Mireva berbeda pada satu alur utuh dan keuangan pernikahan yang serius (pembagian biaya antar pihak, simulasi jumlah tamu, arus kas vendor, rekap amplop dan kado, biaya bersih), serta template lokal per adat. Semua modul saling terhubung.

## Operating Context

Bahasa UI Indonesia, struktur siap i18n. Semua nominal Rupiah integer. Zona waktu default Asia/Jakarta (WITA/WIT didukung). Mobile-first, jalan di HP murah dan jaringan 3G. Konten adat dan administrasi pernikahan selalu draf yang wajib direviu manusia; produk tidak mengklaim persyaratan resmi. Mireva tidak menampung atau memproses dana tamu.

## Capabilities and Constraints

Stack tetap: Next.js 16 App Router, Tailwind 4, shadcn/ui (base-nova, @base-ui/react), lucide, next-intl, Supabase. Teks UI hanya lewat `messages/id.json`. Nama, tagline, dan domain hanya di `src/config/brand.ts`. Dibangun sekarang: auth, wedding bersama, anggota, checklist + lampiran, rundown, anggaran + pembayaran. Fase berikutnya (belum ada UI): vendor, tamu, undangan, check-in, wishlist kado, moodboard, album, asisten AI.

## Brand Commitments

Nama produk: Mireva (final). Sapaan ke pengguna: "Anda", sopan dan hangat, sesuai copy yang sudah ada. Semua desain, template, teks, dan aset harus orisinal; tidak meniru tampilan atau copy Katsudoto, Viding, atau kompetitor lain.

## Evidence on Hand

Tidak ada testimoni, angka pelanggan, harga, atau logo. Jangan mengarang. Data demo harus diberi label sintetis. Sumber kebenaran fitur: `docs/BRIEF.md`, `docs/SPEC.md`.

## Product Principles

1. Satu alur, bukan kumpulan fitur: tiap layar menjawab "apa berikutnya" dan terhubung ke modul lain.
2. Uang harus terbaca tanpa ragu: angka Rupiah rata kanan, tabular, status jelas.
3. Aman untuk orang yang sedang sibuk dan gugup: aksi yang mengubah data jelas, tidak ada kejutan.
4. Jujur soal batas: konten adat dan administrasi ditandai draf, tidak ada klaim resmi.
5. Berjalan di HP murah dan jaringan lambat; HP dan laptop sama penting.

## Accessibility & Inclusion

Kontras memadai, label form, navigasi keyboard, target sentuh cukup besar. Pemakai lintas usia (orang tua dan panitia keluarga ikut memakai), jadi ukuran teks dan kejelasan lebih utama dari gaya.
