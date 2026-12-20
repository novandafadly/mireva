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

## Daftar migrasi yang menunggu (13 Desember 2026)

- `20261204000100_public_rsvp_stats.sql`: fungsi `rpc_public_rsvp_stats` (hanya `service_role`). Rollback: `drop function public.rpc_public_rsvp_stats(text), private.public_rsvp_stats(text);`.
- `20261204000200_planning_activity.sql`: tabel `planning_activity`, 6 trigger, `rpc_planning_activation_report`. Verifikasi: 6 trigger berawalan `planning_activity_`. Rollback: `drop table public.planning_activity cascade; drop function public.rpc_planning_activation_report(date), private.planning_activation_report(date), private.record_planning_activity() cascade;`.
- `20261220000100_budget_category_icon.sql`: kolom `budget_categories.icon` (nullable, dengan check bentuk kunci). Terapkan sebelum merge PR Sprint 3. Verifikasi: `select column_name from information_schema.columns where table_name = 'budget_categories' and column_name = 'icon';`. Rollback: `alter table public.budget_categories drop column icon;`.
