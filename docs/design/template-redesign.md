# Redesain template undangan (#53)

Dokumen ini mencatat perbandingan layout lama (kartu bertumpuk, `legacy/legacy-view.tsx`) dengan layout baru (prototype Daun Botani), apa yang dipertahankan dari masing-masing, dan alasannya.

## Keputusan

Layout baru dipakai sebagai dasar, tetapi mesin render lama dipertahankan sebagai kontrak. Tiap template punya `view.tsx`, font, CSS, dan ornamen sendiri; perilaku (gate, hitung mundur, hadiah, buku tamu, lightbox) dibagi lewat `src/invitation/shared/`.

## Diambil dari layout lama

| Dipertahankan                                                                    | Alasan                                                                    |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Render berbasis `sections` dalam urutan editor, bagian kosong disembunyikan      | Editor blok (#39) mengatur urutan dan visibilitas; tidak boleh regresi    |
| Token warna per template + `applyThemeOverride` (accent, accentSoft, pageBg, font) | Tema kustom pemilik (#44) tetap berlaku di semua template                |
| Banner pratinjau, `main` vs `div` untuk pratinjau, watermark lewat `hasWatermark` | Perilaku pratinjau pemilik dan batas paket tidak berubah                  |
| Model data dan skema tidak diubah selain dua URL foto mempelai (opsional)        | Undangan yang sudah tersimpan tetap valid                                 |
| Slot RSVP/tamu dari `/u/[slug]` (`guestSlot`), cek-in dan alur tamu              | Alur RSVP, check-in, dan tamu tidak boleh berubah                         |

## Diambil dari layout baru

| Dipertahankan                                                                      | Alasan                                                                      |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Cover "Buka Undangan" dengan nama tamu, isi terkunci (`inert`) sampai dibuka       | Pengalaman pembuka ala undangan cetak; musik hanya mulai dari tombol (D-014) |
| Tombol "Buka tanpa musik" dan tombol bisukan                                       | Pilihan eksplisit tamu, konsisten dengan D-014                              |
| Hero penuh layar, hitung mundur nyata dari sesi pertama                            | Fokus utama per layar, informasi waktu langsung terlihat                    |
| Profil mempelai dengan foto opsional (inisial bila kosong)                         | Kesan personal tanpa memaksa unggah foto                                    |
| Galeri dengan lightbox `<dialog>` native (panah, Escape, fokus kembali)            | Foto bisa dilihat besar tanpa pustaka tambahan                              |
| Tanda kasih disembunyikan dengan tombol salin nomor                                | Privasi rekening, satu ketukan untuk menyalin                               |
| Buku tamu berhalaman dan statistik RSVP asli (RPC `rpc_public_rsvp_stats`)         | Bukti sosial nyata, tanpa angka karangan; hanya tampil bila ada data        |
| Gerak saat gulir lewat CSS `animation-timeline: view()`, mati di reduced-motion    | Tanpa JS tambahan, aman untuk pengguna yang menghindari gerak               |
| Font dan ornamen SVG orisinal per template                                         | Template tidak lagi terasa seragam atau generik                             |

## Batasan yang dijaga

- Lighthouse mobile >= 85 untuk setiap template (diukur di CI lokal, bukan klaim).
- Kontras WCAG AA pada tema bawaan, fokus terlihat, target sentuh >= 44px.
- Tidak ada overflow horizontal di 390px; axe tanpa pelanggaran serius/kritis.
- Tidak ada angka, testimoni, atau klaim karangan; foto tanpa unggahan memakai placeholder jujur.
