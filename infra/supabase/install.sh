#!/bin/sh
# Menyiapkan satu instance Supabase self-hosted di direktori kosong.
# Aman dijalankan ulang: .env yang sudah ada tidak ditimpa.
#
#   sh install.sh <direktori-instance>
#
# Sesudahnya isi nilai khusus server di <direktori>/docker/.env (lihat
# README.md), lalu `docker compose up -d`. Skrip ini tidak mencetak rahasia.

set -eu

# Commit supabase/supabase yang sudah diuji bersama compose.mireva.yml.
UPSTREAM_COMMIT=fa9594b21317f6042c389014d7e797224ba734a9
UPSTREAM_URL=https://github.com/supabase/supabase.git

target=${1:?"pemakaian: sh install.sh <direktori-instance>"}
here=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)

umask 077
mkdir -p "$target"
chmod 700 "$target"

if [ ! -d "$target/docker" ]; then
  source_dir="$target/upstream"
  git init -q "$source_dir"
  git -C "$source_dir" remote add origin "$UPSTREAM_URL"
  git -C "$source_dir" sparse-checkout set docker
  git -C "$source_dir" fetch -q --depth 1 --filter=blob:none origin "$UPSTREAM_COMMIT"
  git -C "$source_dir" checkout -q FETCH_HEAD
  cp -R "$source_dir/docker" "$target/docker"
  rm -rf "$source_dir"

  # SEC-05: batasi izin direktori instance ke owner-only, dan hanya buka izin baca
  # berkas konfigurasi statis yang dibaca proses non-root di dalam container.
  chmod 700 "$target/docker"
  chmod 755 "$target/docker/volumes"
  find "$target/docker/volumes" -type d -exec chmod 755 {} +
  find "$target/docker/volumes" -type f -exec chmod 644 {} +
  find "$target/docker/volumes" -type f -name "*.sh" -exec chmod 755 {} +
fi

# SEC-04: hapus query string dari log Envoy & batasi CORS ke SITE_URL.
sh "$here/patch-envoy-lds.sh" "$target/docker/volumes/api/envoy/lds.template.yaml"
chmod 644 "$target/docker/volumes/api/envoy/lds.template.yaml"

cp "$here/compose.mireva.yml" "$target/docker/compose.mireva.yml"
chmod 644 "$target/docker/compose.mireva.yml"

cd "$target/docker"

if [ -f .env ]; then
  echo ".env sudah ada, kunci tidak dibuat ulang."
  exit 0
fi

cp .env.example .env
chmod 600 .env
# Kedua skrip mencetak rahasia ke stdout, jadi keluarannya dibuang.
sh utils/generate-keys.sh --update-env >/dev/null
sh utils/add-new-auth-keys.sh --update-env >/dev/null
rm -f .env.old docker-compose.yml.old

# SEC-08: validasi seluruh kunci rahasia wajib tidak kosong atau bernilai bawaan.
for name in POSTGRES_PASSWORD JWT_SECRET JWT_KEYS JWT_JWKS SUPABASE_PUBLISHABLE_KEY \
  SUPABASE_SECRET_KEY DASHBOARD_PASSWORD SECRET_KEY_BASE REALTIME_DB_ENC_KEY \
  VAULT_ENC_KEY PG_META_CRYPTO_KEY; do
  value=$(grep "^$name=" .env | cut -d= -f2- || true)
  example=$(grep "^$name=" .env.example | cut -d= -f2- || true)
  if [ -z "$value" ] || [ "$value" = "$example" ]; then
    echo "Gagal: $name masih kosong atau bawaan." >&2
    exit 1
  fi
done

sh "$here/set-env.sh" .env COMPOSE_FILE docker-compose.yml:compose.mireva.yml
# SEC-08: bawaan aman — tutup pendaftaran baru hingga SMTP & SPF/DKIM/DMARC siap.
sh "$here/set-env.sh" .env DISABLE_SIGNUP true
sh "$here/set-env.sh" .env ENABLE_EMAIL_AUTOCONFIRM false
sh "$here/set-env.sh" .env ENABLE_ANONYMOUS_USERS false
sh "$here/set-env.sh" .env ENABLE_PHONE_SIGNUP false
sh "$here/set-env.sh" .env ENABLE_PHONE_AUTOCONFIRM false

echo "Instance siap di $target/docker. Isi nilai khusus server di .env."
