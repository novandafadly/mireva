#!/bin/sh
# Membatasi port gateway hanya untuk reverse proxy (IPv4 & IPv6, SEC-01).
#
# Port yang dipublikasikan Docker lewat chain FORWARD, bukan INPUT, jadi
# aturannya dipasang di DOCKER-USER. `--ctdir ORIGINAL` wajib: tanpa itu paket
# balasan ikut di-drop. Untuk komunikasi lintas VM, jalankan trafik gateway di
# atas tunnel terenkripsi WireGuard (/30) dan bind ke alamat WireGuard/loopback.
#
#   sh firewall.sh up|down <alamat-bind-ipv4> <port> <ip-proxy-ipv4> [ip-proxy-ipv6]

set -eu

action=${1:?up atau down}
bind=${2:?alamat bind IPv4}
port=${3:?port}
proxy=${4:?IPv4 reverse proxy}
proxy6=${5:-}

rule_v4() {
  iptables "$1" DOCKER-USER ! -s "$proxy/32" -p tcp -m conntrack \
    --ctorigdst "$bind" --ctorigdstport "$port" --ctdir ORIGINAL \
    -m comment --comment mireva-gw -j DROP
}

rule_v6() {
  if ! command -v ip6tables >/dev/null 2>&1; then
    return 0
  fi
  if [ -n "$proxy6" ]; then
    ip6tables "$1" DOCKER-USER ! -s "$proxy6/128" -p tcp -m conntrack \
      --ctorigdstport "$port" --ctdir ORIGINAL \
      -m comment --comment mireva-gw6 -j DROP
  else
    # Bila IPv6 proxy tidak dipakai, tolak seluruh trafik baru IPv6 ke port gateway.
    ip6tables "$1" DOCKER-USER -p tcp -m conntrack \
      --ctorigdstport "$port" --ctdir ORIGINAL \
      -m comment --comment mireva-gw6 -j DROP
  fi
}

case "$action" in
  up)
    rule_v4 -C 2>/dev/null || rule_v4 -I
    rule_v6 -C 2>/dev/null || rule_v6 -I
    ;;
  down)
    while rule_v4 -C 2>/dev/null; do rule_v4 -D; done
    while rule_v6 -C 2>/dev/null; do rule_v6 -D; done
    ;;
  *)
    echo "aksi tidak dikenal: $action" >&2
    exit 1
    ;;
esac
