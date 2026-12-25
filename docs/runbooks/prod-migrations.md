# Menerapkan migrasi database ke produksi

Deploy aplikasi tidak menjalankan migrasi (`infra/app/README.md`). Setiap migrasi baru harus diterapkan manual di VM database sebelum atau sesudah deploy, sesuai urutan nama berkas. Jangan menjalankan `pnpm test:db` di produksi.

Catatan: nama service `db` dan role `supabase_admin` berasal dari `infra/supabase/README.md` dan `backup.sh`; cocokkan dengan `docker compose ps` di server. Alamat IP dan nama pengguna tidak ditulis di repo.

1. Masuk ke VM database lewat VM aplikasi sebagai jump host: `ssh -J <user>@<vm-app> <user>@<vm-db>`, lalu `cd <folder-compose-supabase> && docker compose ps`.
2. Backup dulu: `sudo systemctl start mireva-backup.service` lalu `sudo journalctl -u mireva-backup.service -n 30 --no-pager`. Tanpa backup terjadwal, gunakan `docker compose exec -T db pg_dump -U supabase_admin -Fc postgres > pre-migrasi.dump` (berisi data tamu: `chmod 600`, hapus setelah selesai).
3. Salin berkas dari mesin pengembangan: `scp -o ProxyJump=<user>@<vm-app> supabase/migrations/<berkas>.sql <user>@<vm-db>:~/`.
4. Cek versi terakhir: `docker compose exec -T db psql -U supabase_admin -d postgres -c "select version from supabase_migrations.schema_migrations order by 1 desc limit 3;"`.
5. Terapkan berurutan, satu transaksi per berkas: `docker compose exec -T db psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -1 < ~/<berkas>.sql`.
6. Catat versi: `insert into supabase_migrations.schema_migrations (version, name) values ('<versi>','<nama>') on conflict do nothing;`.
7. Verifikasi: fungsi atau tabel ada (`to_regprocedure`, `to_regclass`), grant hanya untuk `service_role` (`has_function_privilege`, `has_table_privilege` untuk `anon` dan `authenticated` bernilai false), RLS aktif (`relrowsecurity`).
8. Gagal: berkas yang gagal tidak meninggalkan apa pun (`-1`). Laporkan teks error persisnya; jangan mengubah SQL langsung di server. Pulihkan dari backup hanya dengan persetujuan pemilik.
9. Bersihkan berkas `.sql` yang disalin dan dump mentah.

## Daftar migrasi yang menunggu

Tidak ada. Semua 31 migrasi di `supabase/migrations/` sudah terpasang di produksi; yang terbaru adalah `20261225000100_storage_read_scope_and_audit_fk.sql` (25 Desember 2026, setelah backup). Sebelumnya: `20261224000100_audio_upload_cancel_order_and_acl.sql` (24 Desember 2026). Tambahkan entri di bagian ini setiap kali sebuah PR membawa migrasi baru, lengkap dengan isi, perintah verifikasi, dan rollback, lalu hapus entri setelah terpasang.

## Pola verifikasi untuk migrasi bucket dan hak fungsi

Untuk migrasi yang mengubah bucket atau hak fungsi, pakai pola verifikasi ini:

- `select allowed_mime_types from storage.buckets where id = 'invitation-media';` memuat tipe yang diharapkan.
- `select to_regprocedure('<skema>.<fungsi>(<tipe>)');` tidak null.
- `has_function_privilege('<peran>', '<fungsi>', 'EXECUTE')` bernilai `false` untuk `anon` dan peran yang tidak berhak, dan `true` hanya untuk peran yang dimaksud.
- Fungsi trigger di skema `private` tidak boleh dapat dijalankan oleh `public`, `anon`, atau `authenticated`.
