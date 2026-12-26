# Supabase self-hosted

Menjalankan bagian inti Supabase (Postgres 17, Auth, PostgREST, Storage, gateway) dengan konfigurasi Docker resmi yang dipatok ke satu commit, ditambah `compose.mireva.yml`. Keputusannya dicatat di D-031.

Repo ini publik. Alamat IP, nama host, dan rahasia tidak ditulis di sini: semuanya ada di `.env` dan unit systemd di server.

Studio, postgres-meta, Realtime, imgproxy, Edge Functions, dan pooler tidak dijalankan. Realtime dibutuhkan mulai modul 1.8.

## Memasang instance

Butuh Docker dengan Compose 2.24 ke atas, `git`, `openssl`, dan Node 16+ atau image `node:26-alpine`.

```bash
sh install.sh /opt/mireva/prod
```

Skrip mengambil berkas resmi, membuat semua kunci, dan menulis `docker/.env` dengan izin 600 tanpa mencetak rahasia. Lalu isi nilai khusus server dengan `sh set-env.sh <berkas> <KEY> <VALUE>` atau editor:

| Variabel                           | Isi                                                       |
| ---------------------------------- | --------------------------------------------------------- |
| `COMPOSE_PROJECT_NAME`             | nama unik per instance                                    |
| `MIREVA_DB_PORT`                   | port Postgres di loopback                                 |
| `MIREVA_GW_BIND`, `MIREVA_GW_PORT` | alamat privat dan port gateway. Instance uji: `127.0.0.1` |
| `MIREVA_SUBNET`                    | subnet `/24` di luar pool bawaan Docker dan belum dipakai |
| `SUPABASE_PUBLIC_URL`              | URL publik API                                            |
| `API_EXTERNAL_URL`                 | URL publik API + `/auth/v1`                               |
| `SITE_URL`                         | URL aplikasi web                                          |
| `ADDITIONAL_REDIRECT_URLS`         | `<URL aplikasi>/**`. Hanya domain milik sendiri           |
| `DISABLE_SIGNUP`                   | `true` sampai SMTP terpasang                              |

Bila gateway tidak di loopback, batasi port-nya ke reverse proxy **sebelum** start. Port Docker tidak melewati chain `INPUT`, jadi `ufw` saja tidak cukup:

```bash
sudo sh firewall.sh up <alamat-bind> <port> <ip-proxy>
```

Pasang sebagai unit systemd `oneshot` dengan `PartOf=docker.service` dan `WantedBy=docker.service` supaya terpasang lagi setelah reboot. Lalu:

```bash
cd /opt/mireva/prod/docker && docker compose up -d --wait
```

## Migrasi

Dari mesin pengembangan, lewat SSH tunnel ke port Postgres loopback. Kata sandinya `POSTGRES_PASSWORD` di `.env` server.

```bash
pnpm exec supabase db push --db-url "postgresql://postgres:<sandi>@127.0.0.1:<port-tunnel>/postgres"
pnpm exec supabase db advisors --remote="postgresql://postgres:<sandi>@127.0.0.1:<port-tunnel>/postgres"
```

Baca dulu daftar migrasi yang akan diterapkan. Bila database sudah berisi data, buat backup lebih dulu.

**Jangan menjalankan `pnpm test:db` pada instance produksi.** `000_setup.test.sql` membuat skema `tests` permanen yang bisa membuat pengguna dan berpindah peran. Jalankan pgTAP pada instance uji terpisah, atau biarkan CI.

## Akses publik & jaringan privat

- `nginx-site.conf` meneruskan hanya `/auth/v1`, `/rest/v1`, `/storage/v1` (tanpa protokol S3), dan `/realtime/v1` (WebSocket, aktif mulai modul 1.8) dengan TLS 1.2/1.3, HSTS, `server_tokens off`, dan `limit_req`. Ganti `__DOMAIN__` dan `__UPSTREAM__`, pasang setelah DNS mengarah ke server proxy, lalu terbitkan sertifikat dengan `certbot`. Ganti juga `__APP_SERVER_IP__` dengan alamat keluar server aplikasi: alamat itu dikecualikan dari `limit_req` umum (`geo` dan `map`, kunci kosong berarti tidak dibatasi) supaya semua pengunjung tidak dihitung sebagai satu klien. Batas per pengunjung tetap dijaga aplikasi. Jangan commit alamat asli.

### Pembaruan sertifikat otomatis

Certbot memperbarui sertifikat, tetapi nginx baru memakai berkas baru setelah reload. Pasang hook supaya reload ikut berjalan:

```bash
sudo mkdir -p /etc/letsencrypt/renewal-hooks/deploy
sudo tee /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh >/dev/null <<'EOF'
#!/bin/sh
nginx -t && systemctl reload nginx
EOF
sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh
```

Uji tanpa menerbitkan sertifikat sungguhan: `sudo certbot renew --dry-run`. Pastikan keluarannya sukses dan `systemctl list-timers` menampilkan timer `certbot`. Pasang juga pemantau yang memberi tahu bila masa berlaku sertifikat tinggal kurang dari 14 hari.

- `install.sh` otomatis menjalankan `patch-envoy-lds.sh` (SEC-04) agar log Envoy tidak mencatat query string dan CORS dibatasi ke `${SITE_URL}`. Skrip ini juga menambahkan `${SITE_URL}` ke `sed` di `docker-entrypoint.sh` Envoy, dan `compose.mireva.yml` meneruskan `SITE_URL` ke service `api-gw`; setelah mengubah salah satunya, buat ulang container: `docker compose up -d --force-recreate api-gw`, serta menyetel `DISABLE_SIGNUP=true` sebagai bawaan aman hingga SMTP siap.
- Komunikasi lintas VM wajib lewat tunnel terenkripsi WireGuard `/30` (atau loopback bila aplikasi dan Supabase di satu VM OCI, D-034). `firewall.sh` membatasi port gateway baik di `iptables` maupun `ip6tables` (`DOCKER-USER`).
- Auth membatasi laju per IP. Lihat D-034 untuk strategi auth klien + Cloudflare Turnstile agar tidak terjadi shared-IP lockout.

## Email (SMTP) dan Google OAuth

Isi langsung di `docker/.env` di server dengan editor. Jangan dikirim lewat chat atau disimpan di repo.

- Email (Resend terpadu, D-035): `SMTP_HOST`, `SMTP_PORT=587`, `SMTP_USER`, `SMTP_PASS`, `SMTP_ADMIN_EMAIL`, `SMTP_SENDER_NAME`. Pastikan SPF/DKIM/DMARC aktif dan uji kirim berhasil, baru set `DISABLE_SIGNUP=false`. Biarkan `ENABLE_EMAIL_AUTOCONFIRM=false`: undangan anggota mengandalkan email yang terverifikasi.
- Google: `GOOGLE_ENABLED=true`, `GOOGLE_CLIENT_ID`, `GOOGLE_SECRET`. Di Google Cloud Console, redirect URI-nya `<API_EXTERNAL_URL>/callback`.

Terapkan dengan `docker compose up -d --wait auth`.

## Variabel aplikasi (OCI self-hosted, D-032)

| Variabel                               | Sumber                                                                                                            |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | sama dengan `SUPABASE_PUBLIC_URL`                                                                                 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `SUPABASE_PUBLISHABLE_KEY` di `.env` server                                                                       |
| `SUPABASE_SECRET_KEY`                  | `SUPABASE_SECRET_KEY` di `.env` server. Hanya server, tandai sensitif. Dipakai route tamu/crew, cron, dan webhook |
| `NEXT_PUBLIC_SITE_URL`                 | URL produksi aplikasi                                                                                             |

## Backup terenkripsi 3-2-1 & Restore Drill

Pasang `age` dan `rclone` di server, buat pasangan kunci `age-keygen` (simpan kunci privat **di luar** server), lalu buat `/etc/mireva/backup.env` (`chmod 600`) berisi `BACKUP_AGE_RECIPIENT`, `BACKUP_R2_REMOTE`, `BACKUP_OCI_REMOTE`, dan `BACKUP_HEALTHCHECK_URL`.

```bash
sudo cp mireva-backup.service mireva-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now mireva-backup.timer
```

`backup.sh` menyimpan `postgres.dump.age`, `globals.sql.age`, `db-config.tar.gz.age` (bila ada), `storage.tar.gz.age`, dan `env.age`. **Semua artefak terenkripsi**; berkas mentah dihapus sebelum snapshot dipromosikan atau diunggah (dump berisi data tamu, `globals.sql` berisi hash kata sandi role). Skrip membersihkan `.partial` otomatis via `trap`, menyinkronkan ke R2/OCI Object Storage (D-033), dan mengirim ping dead-man's switch saat sukses. Pulihkan dengan kunci privat di mesin yang aman, tanpa menulis berkas mentah ke disk, mis. `age -d -i <kunci-privat> postgres.dump.age | docker compose exec -T db pg_restore -U supabase_admin -d <database-uji> --no-owner --no-privileges`. Lakukan uji pulih (restore drill) ke instance uji, bukan produksi, minimal per kuartal dan sebelum beta publik.

## Memperbarui versi

Naikkan `UPSTREAM_COMMIT` di `install.sh`, pasang ke instance uji baru, jalankan pgTAP dan alur asap, baca `docker/CHANGELOG.md` dari upstream, baru perbarui produksi setelah backup.
