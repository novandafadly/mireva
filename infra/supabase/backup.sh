#!/bin/sh
# Backup terenkripsi satu instance Supabase (SEC-05, OPS-01, D-033):
# - Database (`pg_dump -Fc`) + role/globals (`pg_dumpall --globals-only`)
# - Objek Storage (`/var/lib/storage`) + volume `db-config` bila ada
# - Semua artefak dienkripsi dengan `age` (`*.age`); tidak ada berkas mentah yang
#   tersisa di snapshot maupun yang diunggah. Pulihkan dengan:
#     age -d -i <kunci-privat> postgres.dump.age | pg_restore ...
# - Opsional: sinkronisasi off-site 3-2-1 via `rclone` (OCI Object Storage + R2)
# - Opsional: ping dead-man's switch (`BACKUP_HEALTHCHECK_URL`) saat sukses
#
#   BACKUP_AGE_RECIPIENT="age1..." \
#   BACKUP_R2_REMOTE="r2:mireva-backups/prod" \
#   BACKUP_OCI_REMOTE="oci:mireva-backups/prod" \
#   BACKUP_HEALTHCHECK_URL="https://hc-ping.com/<uuid>" \
#   sh backup.sh <direktori-instance> <direktori-backup> [hari-disimpan]

set -eu

instance=${1:?direktori instance}
destination=${2:?direktori backup}
keep_days=${3:-7}

age_recipient=${BACKUP_AGE_RECIPIENT:?"isi BACKUP_AGE_RECIPIENT (kunci publik age) agar .env terenkripsi"}
r2_remote=${BACKUP_R2_REMOTE:-}
oci_remote=${BACKUP_OCI_REMOTE:-}
healthcheck_url=${BACKUP_HEALTHCHECK_URL:-}

if ! command -v age >/dev/null 2>&1; then
  echo "Gagal: utilitas 'age' belum terpasang untuk mengenkripsi .env." >&2
  exit 1
fi

umask 077
mkdir -p "$destination"
chmod 700 "$destination"

stamp=$(date -u +%Y%m%dT%H%M%SZ)
target="$destination/$stamp"
partial="$target.partial"

# OPS-01: pastikan direktori .partial selalu dibersihkan bila skrip berhenti/gagal.
cleanup() {
  rm -rf "$partial"
}
trap cleanup EXIT INT TERM

# Bersihkan sisa .partial lama (> 1 hari) dari kegagalan sebelumnya.
find "$destination" -mindepth 1 -maxdepth 1 -type d -name '*.partial' -mtime +0 -exec rm -rf {} +

mkdir -p "$partial"
cd "$instance/docker"

# 1. Database dump + globals (role/hak).
docker compose exec -T db pg_dump -U supabase_admin -d postgres -Fc >"$partial/postgres.dump"
docker compose exec -T db pg_dumpall -U supabase_admin --globals-only >"$partial/globals.sql"

# 2. Volume db-config (kunci internal db/pgsodium) bila tersedia.
if docker compose exec -T db test -d /etc/postgresql-custom >/dev/null 2>&1; then
  docker compose exec -T db tar -C /etc/postgresql-custom -czf - . >"$partial/db-config.tar.gz"
  tar -tzf "$partial/db-config.tar.gz" >/dev/null
fi

# 3. File Storage: GNU tar mengembalikan exit code 1 bila ada file berubah saat dibaca.
tar_status=0
docker compose exec -T storage tar -C /var/lib/storage -czf - . >"$partial/storage.tar.gz" || tar_status=$?
if [ "$tar_status" -ne 0 ] && [ "$tar_status" -ne 1 ]; then
  echo "Gagal: arsip Storage gagal dengan exit code $tar_status" >&2
  exit "$tar_status"
fi

# 4. SEC-05: enkripsi .env dengan age (kunci privat disimpan di luar server).
age -r "$age_recipient" -o "$partial/env.age" .env

# 5. Verifikasi integritas seluruh artefak sebelum promosi atomik.
docker compose exec -T db pg_restore --list <"$partial/postgres.dump" >/dev/null
test -s "$partial/globals.sql"
tar -tzf "$partial/storage.tar.gz" >/dev/null
test -s "$partial/env.age"

# 5b. Enkripsi artefak lain sebelum disimpan atau diunggah: dump berisi data tamu dan
# globals.sql berisi hash kata sandi role. Berkas mentah dihapus setelah hasilnya
# terbukti tidak kosong.
for f in postgres.dump globals.sql db-config.tar.gz storage.tar.gz; do
  [ -f "$partial/$f" ] || continue
  age -r "$age_recipient" -o "$partial/$f.age" "$partial/$f"
  test -s "$partial/$f.age"
  rm -f "$partial/$f"
done

mv "$partial" "$target"
trap - EXIT INT TERM

# 6. Salinan off-site 3-2-1 (Cloudflare R2 dan/atau OCI Object Storage) via rclone.
if [ -n "$r2_remote" ] || [ -n "$oci_remote" ]; then
  if ! command -v rclone >/dev/null 2>&1; then
    echo "Gagal: rclone tidak ditemukan untuk sinkronisasi off-site." >&2
    exit 1
  fi
  if [ -n "$r2_remote" ]; then
    rclone copy "$target" "$r2_remote/$stamp" --transfers 4 --checkers 4
  fi
  if [ -n "$oci_remote" ]; then
    rclone copy "$target" "$oci_remote/$stamp" --transfers 4 --checkers 4
  fi
fi

# 7. Retensi lokal.
find "$destination" -mindepth 1 -maxdepth 1 -type d -mtime +"$keep_days" -exec rm -rf {} +

# 8. Dead-man's switch: kirim sinyal sukses ke layanan pemantau eksternal.
if [ -n "$healthcheck_url" ] && command -v curl >/dev/null 2>&1; then
  curl -fsS -m 10 --retry 3 "$healthcheck_url" >/dev/null
fi

echo "Backup selesai: $target"
