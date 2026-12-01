#!/bin/sh
# Hardening lds.template.yaml milik gateway Envoy upstream (SEC-04):
# 1. Menghapus query string dari access_log agar token verifikasi & signed URL
#    tidak tercatat di stdout/log container.
# 2. Mengganti wildcard CORS (`regex: ".*"`) pada virtual host utama dengan
#    origin aplikasi eksplisit (`${SITE_URL}`).
#
#   sh patch-envoy-lds.sh <path-ke-lds.template.yaml>

set -eu

target=${1:?"pemakaian: sh patch-envoy-lds.sh <lds.template.yaml>"}
if [ ! -f "$target" ]; then
  echo "Gagal: berkas tidak ditemukan: $target" >&2
  exit 1
fi

tmp="$target.tmp"
awk '
  BEGIN { log_patched = 0; cors_patched = 0; in_regex_block = 0 }
  /%REQ\(X-ENVOY-ORIGINAL-PATH\?:PATH\)%/ {
    gsub(/%REQ\(X-ENVOY-ORIGINAL-PATH\?:PATH\)%/, "%REQ_WITHOUT_QUERY(X-ENVOY-ORIGINAL-PATH?:PATH)%")
    log_patched = 1
  }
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

mv "$tmp" "$target"
