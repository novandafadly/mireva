#!/bin/sh
# Hardening gateway Envoy upstream (SEC-04). Mengubah dua berkas di folder yang sama:
#
# lds.template.yaml
#   1. access_log: query string dibuang dari path (`%REQ_WITHOUT_QUERY(...)%`) supaya
#      token verifikasi dan signed URL tidak tercatat di stdout container. Envoy
#      menolak formatter ini tanpa ekstensi, jadi blok `formatters` ikut ditambahkan.
#   2. CORS: wildcard `regex: ".*"` pada virtual host utama diganti origin aplikasi
#      eksplisit, `${SITE_URL}`.
#
# docker-entrypoint.sh
#   3. Entrypoint upstream hanya mengganti variabel yang dikenalnya lewat `sed`.
#      `${SITE_URL}` ditambahkan ke daftar itu; tanpa ini CORS cocok dengan teks
#      harfiah `${SITE_URL}` dan semua panggilan browser ditolak. Nilainya datang
#      dari environment service `api-gw` (lihat compose.mireva.yml).
#
# Aman dijalankan berulang: bagian yang sudah dipatch dilewati. Gagal keras bila
# pola yang dicari tidak ada (upstream berubah), supaya tidak ada patch setengah jadi.
#
#   sh patch-envoy-lds.sh <path-ke-lds.template.yaml>

set -eu

target=${1:?"pemakaian: sh patch-envoy-lds.sh <lds.template.yaml>"}
if [ ! -f "$target" ]; then
  echo "Gagal: berkas tidak ditemukan: $target" >&2
  exit 1
fi

entrypoint="$(dirname "$target")/docker-entrypoint.sh"
if [ ! -f "$entrypoint" ]; then
  echo "Gagal: docker-entrypoint.sh tidak ditemukan di folder yang sama: $entrypoint" >&2
  exit 1
fi

# Periksa entrypoint lebih dulu supaya kegagalan tidak meninggalkan patch setengah jadi.
if ! grep -q 'SITE_URL' "$entrypoint" && ! grep -qF 's|\${DASHBOARD_BASIC_AUTH}|' "$entrypoint"; then
  echo "Gagal: baris sed DASHBOARD_BASIC_AUTH tidak ditemukan di docker-entrypoint.sh." >&2
  exit 5
fi

tmp="$target.tmp"
tmp_entry="$entrypoint.tmp"
trap 'rm -f "$tmp" "$tmp_entry"' EXIT

has_formatter=0
if grep -q 'envoy.formatter.req_without_query' "$target"; then
  has_formatter=1
fi

awk -v has_formatter="$has_formatter" '
  BEGIN { log_patched = 0; cors_patched = 0; in_regex_block = 0; tf_indent = ""; tf_seen = 0; fmt_added = 0 }
  /text_format_source:/ {
    tf_indent = $0
    sub(/text_format_source:.*/, "", tf_indent)
    tf_seen = 1
  }
  /%REQ\(X-ENVOY-ORIGINAL-PATH\?:PATH\)%/ {
    gsub(/%REQ\(X-ENVOY-ORIGINAL-PATH\?:PATH\)%/, "%REQ_WITHOUT_QUERY(X-ENVOY-ORIGINAL-PATH?:PATH)%")
    log_patched = 1
    add_formatter = 1
  }
  /%REQ_WITHOUT_QUERY\(X-ENVOY-ORIGINAL-PATH\?:PATH\)%/ { log_patched = 1 }
  /- exact: .\$\{SITE_URL\}./ { cors_patched = 1 }
  /^[[:space:]]*- safe_regex:[[:space:]]*$/ {
    saved_indent = $0
    sub(/- safe_regex:.*/, "", saved_indent)
    saved_line = $0
    in_regex_block = 1
    next
  }
  in_regex_block == 1 {
    if ($0 ~ /^[[:space:]]*regex:[[:space:]]*"\.\*"[[:space:]]*$/ && cors_patched == 0) {
      print saved_indent "- exact: '\''${SITE_URL}'\''"
      cors_patched = 1
      in_regex_block = 0
      next
    } else {
      print saved_line
      in_regex_block = 0
    }
  }
  { print }
  add_formatter == 1 {
    add_formatter = 0
    if (has_formatter == 0 && fmt_added == 0) {
      if (tf_seen == 0) {
        print "Gagal: text_format_source tidak ditemukan untuk menaruh formatters." > "/dev/stderr"
        exit 4
      }
      print tf_indent "formatters:"
      print tf_indent "  - name: envoy.formatter.req_without_query"
      print tf_indent "    typed_config:"
      print tf_indent "      '\''@type'\'': type.googleapis.com/envoy.extensions.formatter.req_without_query.v3.ReqWithoutQuery"
      fmt_added = 1
    }
  }
  END {
    if (in_regex_block == 1) print saved_line
    if (log_patched == 0) {
      print "Gagal: pola access_log Envoy tidak ditemukan untuk dipatch." > "/dev/stderr"
      exit 2
    }
    if (cors_patched == 0) {
      print "Gagal: pola wildcard CORS Envoy tidak ditemukan untuk dipatch." > "/dev/stderr"
      exit 3
    }
  }
' "$target" >"$tmp"
# Tulis ke berkas yang sama (bukan mv) supaya mode dan pemilik aslinya terjaga.
cat "$tmp" >"$target"

if ! grep -q 'SITE_URL' "$entrypoint"; then
  awk '
    index($0, "s|\\${DASHBOARD_BASIC_AUTH}|") && done == 0 {
      indent = $0
      sub(/-e .*/, "", indent)
      print indent "-e \"s|\\${SITE_URL}|${SITE_URL}|g\" \\"
      done = 1
    }
    { print }
    END {
      if (done == 0) {
        print "Gagal: baris sed DASHBOARD_BASIC_AUTH tidak ditemukan di docker-entrypoint.sh." > "/dev/stderr"
        exit 5
      }
    }
  ' "$entrypoint" >"$tmp_entry"
  cat "$tmp_entry" >"$entrypoint"
fi
