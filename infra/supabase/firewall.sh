#!/bin/sh
# Membatasi port gateway hanya untuk reverse proxy.
#
# Port yang dipublikasikan Docker lewat chain FORWARD, bukan INPUT, jadi
# aturannya dipasang di DOCKER-USER. `--ctdir ORIGINAL` wajib: tanpa itu paket
# balasan ikut di-drop.
#
#   sh firewall.sh up|down <alamat-bind> <port> <ip-proxy>

set -eu

action=${1:?up atau down}
bind=${2:?alamat bind}
port=${3:?port}
proxy=${4:?IP reverse proxy}

rule() {
  iptables "$1" DOCKER-USER ! -s "$proxy/32" -p tcp -m conntrack \
    --ctorigdst "$bind" --ctorigdstport "$port" --ctdir ORIGINAL \
    -m comment --comment mireva-gw -j DROP
}

case "$action" in
  up) rule -C 2>/dev/null || rule -I ;;
  down) while rule -C 2>/dev/null; do rule -D; done ;;
  *) echo "aksi tidak dikenal: $action" >&2; exit 1 ;;
esac
