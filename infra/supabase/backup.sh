#!/bin/sh
# Backup lokal satu instance: database, file Storage, dan .env (berisi kunci
# yang dibutuhkan untuk memulihkan). Hasilnya masih di disk yang sama, jadi
# BELUM melindungi dari kerusakan disk atau VM. Salin juga ke luar VM.
#
#   sh backup.sh <direktori-instance> <direktori-backup> [hari-disimpan]

set -eu

instance=${1:?direktori instance}
destination=${2:?direktori backup}
keep_days=${3:-7}

umask 077
stamp=$(date -u +%Y%m%dT%H%M%SZ)
target="$destination/$stamp"
partial="$target.partial"
mkdir -p "$partial"

cd "$instance/docker"
docker compose exec -T db pg_dump -U supabase_admin -d postgres -Fc >"$partial/postgres.dump"
docker compose exec -T storage tar -C /var/lib/storage -czf - . >"$partial/storage.tar.gz"
cp .env "$partial/env"

# Backup yang tidak bisa dibaca dianggap gagal.
docker compose exec -T db pg_restore --list <"$partial/postgres.dump" >/dev/null
tar -tzf "$partial/storage.tar.gz" >/dev/null

mv "$partial" "$target"
find "$destination" -mindepth 1 -maxdepth 1 -type d -mtime +"$keep_days" -exec rm -rf {} +
echo "Backup selesai: $target"
