# Menerapkan migrasi database ke produksi

Deploy aplikasi tidak menjalankan migrasi (`infra/app/README.md`). Setiap migrasi baru harus diterapkan manual di VM database sebelum atau sesudah deploy, sesuai urutan nama berkas. Jangan menjalankan `pnpm test:db` di produksi.

Catatan: nama service `db`, role `supabase_admin`, dan folder `/opt/mireva/prod/docker` berasal dari `infra/supabase/README.md` dan `backup.sh`; cocokkan dengan `docker compose ps` di server. Alamat IP dan nama pengguna tidak ditulis di repo.

1. Masuk ke VM database lewat VM aplikasi sebagai jump host: `ssh -J <user>@<vm-app> <user>@<vm-db>`, lalu `cd /opt/mireva/prod/docker && docker compose ps`.
2. Backup dulu: `sudo systemctl start mireva-backup.service` lalu `sudo journalctl -u mireva-backup.service -n 30 --no-pager`. Tanpa backup terjadwal, gunakan `docker compose exec -T db pg_dump -U supabase_admin -Fc postgres > /root/pre-migrasi.dump` (berisi data tamu: `chmod 600`, hapus setelah selesai).
3. Salin berkas dari mesin pengembangan: `scp -o ProxyJump=<user>@<vm-app> supabase/migrations/<berkas>.sql <user>@<vm-db>:/tmp/`.
4. Cek versi terakhir: `docker compose exec -T db psql -U supabase_admin -d postgres -c "select version from supabase_migrations.schema_migrations order by 1 desc limit 3;"`.
5. Terapkan berurutan, satu transaksi per berkas: `docker compose exec -T db psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -1 < /tmp/<berkas>.sql`.
6. Catat versi: `insert into supabase_migrations.schema_migrations (version, name) values ('<versi>','<nama>') on conflict do nothing;`.
7. Verifikasi: fungsi atau tabel ada (`to_regprocedure`, `to_regclass`), grant hanya untuk `service_role` (`has_function_privilege`, `has_table_privilege` untuk `anon` dan `authenticated` bernilai false), RLS aktif (`relrowsecurity`).
8. Gagal: berkas yang gagal tidak meninggalkan apa pun (`-1`). Laporkan teks error persisnya; jangan mengubah SQL langsung di server. Pulihkan dari backup hanya dengan persetujuan pemilik.
9. Bersihkan `/tmp/*.sql` dan dump mentah.

## Daftar migrasi yang menunggu

- **`20261224000100_audio_upload_cancel_order_and_acl.sql`** (PR #91 — produksi sebelumnya di 29 migrasi, terbaru `20261221000100_add_sinema_hangat_template.sql`):
  - **Isi:** (1) memperluas `allowed_mime_types` bucket `invitation-media` untuk `audio/mpeg`, `audio/mp4`, `audio/ogg` (maks. 5 MB tetap); (2) menambah `private.cancel_pending_order(uuid, uuid)` dan `public.rpc_cancel_pending_order(uuid, uuid)` (`authenticated`, `service_role` saja; owner-only + audit log); (3) mencabut `EXECUTE` dari `public, anon, authenticated` pada 4 fungsi trigger di `private.*` dan mengunci `alter default privileges in schema private revoke all on functions from public, anon, authenticated;`.
  - **Verifikasi:**
    - `select allowed_mime_types from storage.buckets where id = 'invitation-media';` memuat `image/jpeg`, `image/png`, `image/webp`, `image/heic`, `audio/mpeg`, `audio/mp4`, `audio/ogg`.
    - `select to_regprocedure('public.rpc_cancel_pending_order(uuid, uuid)');` tidak null; `has_function_privilege('anon', 'public.rpc_cancel_pending_order(uuid, uuid)', 'EXECUTE')` bernilai `false`; `has_function_privilege('authenticated', 'public.rpc_cancel_pending_order(uuid, uuid)', 'EXECUTE')` bernilai `true`.
    - `has_function_privilege('authenticated', fn, 'EXECUTE')` bernilai `false` untuk `private.invitations_premium_guard()`, `private.seserahan_limits_guard()`, `private.seserahan_budget_link_guard()`, dan `private.album_photos_update_guard()`.
  - **Rollback (bila perlu):** kembalikan `allowed_mime_types` ke 4 tipe gambar saja, `drop function if exists public.rpc_cancel_pending_order(uuid, uuid); drop function if exists private.cancel_pending_order(uuid, uuid);`, dan pulihkan hanya jika ada kebutuhan darurat (tidak disarankan memberi ulang `EXECUTE` pada fungsi trigger). Hapus entri ini setelah terpasang di produksi.
