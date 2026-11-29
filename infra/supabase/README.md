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

## Akses publik

`nginx-site.conf` meneruskan hanya `/auth/v1`, `/rest/v1`, dan `/storage/v1` (tanpa protokol S3). Ganti `__DOMAIN__` dan `__UPSTREAM__`, pasang setelah DNS mengarah ke server proxy, lalu `certbot --nginx -d <domain>`.

Auth membatasi laju per IP. Permintaan Auth dari Server Action datang dari IP server aplikasi, jadi banyak pengguna berbagi jatah yang sama. Pantau bila pengguna sudah banyak.

## Email (SMTP) dan Google OAuth

Isi langsung di `docker/.env` di server dengan editor. Jangan dikirim lewat chat atau disimpan di repo.

- Email: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_ADMIN_EMAIL`, `SMTP_SENDER_NAME`. Setelah terkirim dengan benar, set `DISABLE_SIGNUP=false`. Biarkan `ENABLE_EMAIL_AUTOCONFIRM=false`: undangan anggota mengandalkan email yang terverifikasi.
- Google: `GOOGLE_ENABLED=true`, `GOOGLE_CLIENT_ID`, `GOOGLE_SECRET`. Di Google Cloud Console, redirect URI-nya `<API_EXTERNAL_URL>/callback`.

Terapkan dengan `docker compose up -d --wait auth`.

## Variabel aplikasi (Vercel)

| Variabel                               | Sumber                                                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`             | sama dengan `SUPABASE_PUBLIC_URL`                                                                                        |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `SUPABASE_PUBLISHABLE_KEY` di `.env` server                                                                              |
| `SUPABASE_SECRET_KEY`                  | `SUPABASE_SECRET_KEY` di `.env` server. Hanya server, tandai sensitif. Belum dipakai kode sampai route tamu dan crew ada |
| `NEXT_PUBLIC_SITE_URL`                 | URL produksi aplikasi                                                                                                    |

## Backup

```bash
sh backup.sh /opt/mireva/prod /opt/mireva/backups 7
```

Jadwalkan dengan timer systemd. Hasilnya berisi database, file Storage, dan `.env` (berisi kunci, jaga izinnya). Dua hal yang belum ada dan wajib beres sebelum menyimpan data pengguna nyata:

1. Salinan di luar VM (mis. object storage), terenkripsi.
2. Uji pulih. Backup ini baru diperiksa bisa dibaca, belum pernah dipulihkan.

Kunci enkripsi database (volume `db-config`) tidak ikut. Aplikasi ini belum memakai Vault atau pgsodium. Bila mulai dipakai, volume itu harus ikut di-backup.

## Memperbarui versi

Naikkan `UPSTREAM_COMMIT` di `install.sh`, pasang ke instance uji baru, jalankan pgTAP dan alur asap, baca `docker/CHANGELOG.md` dari upstream, baru perbarui produksi setelah backup.
