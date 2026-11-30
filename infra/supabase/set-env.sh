#!/bin/sh
# Mengganti atau menambah satu baris KEY=VALUE di berkas env.
#
#   sh set-env.sh <berkas> <KEY> <VALUE>

set -eu

file=${1:?berkas}
key=${2:?kunci}
value=${3-}

umask 077
tmp="$file.tmp"
KEY="$key" VALUE="$value" awk '
  BEGIN { key = ENVIRON["KEY"]; value = ENVIRON["VALUE"]; found = 0 }
  index($0, key "=") == 1 { if (!found) print key "=" value; found = 1; next }
  { print }
  END { if (!found) print key "=" value }
' "$file" >"$tmp"
cat "$tmp" >"$file"
rm -f "$tmp"
