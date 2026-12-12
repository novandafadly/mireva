# Album tamu dan ucapan terima kasih

Modul M-23a (issue #33). Tamu mengunggah foto lewat `/u/<slug>/album` tanpa akun.

## Alur unggah

1. Klien memperkecil foto menjadi JPEG (metadata EXIF dibuang) dan memanggil `POST /api/public/album`.
2. Server menerapkan rate limit (per IP dan per slug, longgar karena jaringan venue berbagi IP), memverifikasi Turnstile, lalu memanggil `rpc_reserve_album_photo`.
3. Fungsi database menolak bila persetujuan UU PDP tidak `true`, tipe bukan JPEG/PNG/WebP (SVG dan HTML ditolak), ukuran lebih dari 8 MB, album tidak aktif di paket, atau kuota `album.max_photos` / `album.max_storage_mb` terlampaui. Foto dicatat dengan status `pending`.
4. Server menerbitkan signed upload URL ke bucket `wedding-files` (folder `<wedding_id>/album/`). Berkas tidak lewat server aplikasi.
5. Foto tampil di galeri publik hanya setelah pemilik atau editor dengan izin `album` menyetujuinya. Foto yang ditolak dihapus dari Storage.

## Konfigurasi

- `TURNSTILE_SECRET_KEY` dan `NEXT_PUBLIC_TURNSTILE_SITE_KEY`: bila kosong, verifikasi Turnstile dilewati dan hanya rate limit yang melindungi endpoint. Isi keduanya sebelum album dibuka ke publik.
- Penyimpanan memakai Supabase Storage (bucket `wedding-files`). Pemindahan ke R2/S3 hanya perlu mengganti penerbit signed URL di route dan helper pembacaan di `src/features/album/queries.ts`.

## Penghapusan

Hapus wedding permanen membersihkan bucket `wedding-files` (termasuk folder `album`) lewat `WEDDING_STORAGE_BUCKETS`. Garbage collector berkas yatim tidak menyentuh folder `album`.

## Belum dikerjakan

Laporan akhir PDF (bagian 3.5 di docs/plan/05) belum ada.
