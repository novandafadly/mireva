# Aplikasi di server sendiri

CI membangun image Docker, mengirimnya lewat SSH ke server, lalu menjalankan `docker compose up`. Tidak ada registry. Keputusannya dicatat di D-032. Alamat IP dan rahasia tidak ditulis di repo ini.

## Alur

Push ke `main` → job `check` dan `database` → job `deploy` (environment `production`) → image `mireva-app:<sha>` dikirim ke server → `docker compose up -d --wait` menunggu `/api/health` sehat. Bila tidak sehat dalam 120 detik, job gagal dan log container dicetak.

Migrasi database **tidak** otomatis. Jalankan manual sebelum merge perubahan yang butuh skema baru (lihat `infra/supabase/README.md`).

## Penyiapan server (sekali)

Butuh Docker dengan Compose, nginx, dan certbot. Di OCI, cek arsitekturnya dengan `uname -m`: `x86_64` berarti `linux/amd64`, `aarch64` berarti `linux/arm64`.

```bash
sudo adduser --disabled-password --gecos "" deploy
sudo usermod -aG docker deploy      # grup docker setara akses root: kunci SSH-nya harus dijaga
sudo install -d -o deploy -g deploy /opt/mireva/app
```

Buat `/opt/mireva/app/app.env` dengan izin 600, isi lewat editor di server (jangan lewat chat atau repo):

```
NEXT_PUBLIC_APP_ENV=production
NEXT_PUBLIC_SUPABASE_URL=https://<domain-api>
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key>
SUPABASE_SECRET_KEY=<secret key>
NEXT_PUBLIC_SITE_URL=https://<domain-aplikasi>
NEXT_PUBLIC_SENTRY_DSN=
RESEND_API_KEY=
EMAIL_FROM=
CRON_SECRET=<acak 32 byte, mis. openssl rand -hex 32>
```

Pasang `nginx-site.conf` (ganti `__DOMAIN__` dan `__UPSTREAM__`: `127.0.0.1:3000` bila nginx dan aplikasi satu VM). Karena sertifikat belum ada, pasang dulu hanya blok port 80, terbitkan sertifikat dengan `certbot certonly --webroot -w /var/www/html -d <domain-aplikasi>`, baru pasang seluruh berkas dan reload nginx.

### Pembaruan sertifikat otomatis

Pasang hook supaya nginx memuat sertifikat baru setelah pembaruan:

```bash
sudo mkdir -p /etc/letsencrypt/renewal-hooks/deploy
sudo tee /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh >/dev/null <<'EOF'
#!/bin/sh
nginx -t && systemctl reload nginx
EOF
sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh
```

Uji dengan `sudo certbot renew --dry-run` dan pastikan timer `certbot` aktif (`systemctl list-timers`). Di server Supabase, isi `SITE_URL` dengan `https://<domain-aplikasi>` dan `ADDITIONAL_REDIRECT_URLS` dengan `https://<domain-aplikasi>/**`.

Jaringan OCI: buka ingress TCP 80 dan 443 di security list VCN **dan** di iptables instance (image Ubuntu OCI menolak semuanya selain 22 secara bawaan).

## Aplikasi di VM lain dari nginx (jaringan privat)

Bila nginx berada di VM A dan aplikasi di VM B (mis. VM B hanya punya IP privat):

1. Di VM B, isi `/opt/mireva/app/.env` (izin 600, dibaca `docker compose`, bukan container) dengan `APP_BIND_ADDR=<IP privat VM B>` dan `APP_PORT=<port bebas>`. Di nginx, `__UPSTREAM__` = `<IP privat VM B>:<APP_PORT>`.
2. Batasi port itu di `DOCKER-USER` agar hanya VM A yang boleh mengaksesnya. Contoh dengan `infra/supabase/firewall.sh` (IPv4 dan IPv6): `sh firewall.sh up <IP-privat-VM-B> <APP_PORT> <IP-privat-VM-A>`, dipasang sebagai unit systemd `oneshot` seperti port gateway Supabase.
3. CI tidak bisa menjangkau VM B langsung. Pakai VM A sebagai host perantara: buat user tanpa shell di VM A (`adduser --disabled-password --shell /usr/sbin/nologin`) dengan baris `authorized_keys` `restrict,port-forwarding,permitopen="<IP-privat-VM-B>:22" <kunci-publik>`, dan di VM B batasi kunci yang sama ke `from="<IP-privat-VM-A>",restrict`. Isi variable `DEPLOY_JUMP_HOST` (`<user-jump>@<host-VM-A>`) dan `DEPLOY_HOST` (`deploy@<IP-privat-VM-B>`). `DEPLOY_KNOWN_HOSTS` harus memuat kunci host kedua server. Workflow memakai berkas konfigurasi SSH karena `ssh -J` tidak meneruskan `-i` dan `UserKnownHostsFile` ke host perantara.
4. Timer pengingat (`mireva-maintenance.timer`): isi `APP_LOCAL_URL` di `/etc/mireva/maintenance.env` dengan `http://<APP_BIND_ADDR>:<APP_PORT>`, dan aktifkan timer setelah aplikasi sehat.

## Penyiapan GitHub (sekali)

1. Buat kunci khusus deploy, bukan kunci pribadi Anda:
   ```bash
   ssh-keygen -t ed25519 -f deploy_key -N "" -C github-deploy
   ```
   Isi `deploy_key.pub` ke `~deploy/.ssh/authorized_keys` di server, lalu hapus kedua berkas dari mesin Anda setelah disalin ke GitHub.
2. **Settings → Environments → `production`**: pada _Deployment branches and tags_ pilih _Selected branches_, isi `main` saja. Tanpa ini workflow di branch lain bisa membaca kunci SSH.
3. Environment secrets:
   - `DEPLOY_SSH_KEY`: isi `deploy_key` (kunci privat).
   - `DEPLOY_KNOWN_HOSTS`: keluaran `ssh-keyscan -t ed25519 <host>`. Cocokkan sidik jarinya dengan `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` di server.
4. Environment variables:
   - `DEPLOY_HOST`: `deploy@<host>`.
   - `DEPLOY_JUMP_HOST` (opsional): `<user>@<host-perantara>`, lihat bagian jaringan privat di atas.
   - Job `deploy` berjalan di runner ARM asli (`ubuntu-24.04-arm`, gratis untuk repo publik) dan membangun `linux/arm64`, sesuai server aarch64. Variable `DEPLOY_PLATFORM` tidak dipakai lagi. Bila server pindah ke x86_64, ganti `runs-on` dan `platforms` di `ci.yml`.
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, serta opsional `NEXT_PUBLIC_SENTRY_DSN`. Nilai ini tertanam di bundel browser, jadi bukan rahasia. Kunci Turnstile tidak termasuk: kunci situs dan kunci rahasia dibaca saat jalan dari `app.env`, jadi isi keduanya di sana (`TURNSTILE_SITE_KEY` dan `TURNSTILE_SECRET_KEY`) lalu restart container.
5. Ruleset `main` seperti di README utama (wajib PR dan status check `check` serta `database`).

Port 22 harus terbuka dari internet karena alamat IP runner GitHub berubah-ubah. Matikan login sandi (`PasswordAuthentication no`) dan pasang `fail2ban`. Alternatifnya, jalankan self-hosted runner di server dan tutup port 22.

## Rollback

Tiga image terakhir tersimpan di server:

```bash
ssh deploy@<host> 'docker images mireva-app --format "{{.Tag}}"'
ssh deploy@<host> 'cd /opt/mireva/app && IMAGE_TAG=<sha-lama> docker compose up -d --wait'
```

Rollback aplikasi tidak membatalkan migrasi. Karena itu pecah perubahan skema yang merusak jadi dua rilis: tambah dulu, hapus kemudian.

## Belum ada

Pengingat harian (D-019) dirancang untuk Vercel Cron dan route-nya belum ada. Saat route itu dibuat, panggil dari timer systemd di server, dengan `CRON_SECRET`.
