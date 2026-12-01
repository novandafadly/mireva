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
NEXT_PUBLIC_SUPABASE_URL=https://<domain-api>
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key>
SUPABASE_SECRET_KEY=<secret key>
NEXT_PUBLIC_SITE_URL=https://<domain-aplikasi>
RESEND_API_KEY=
EMAIL_FROM=
```

Pasang `nginx-site.conf` (ganti `__DOMAIN__`), arahkan DNS, lalu `certbot --nginx -d <domain-aplikasi>`. Di server Supabase, isi `SITE_URL` dengan `https://<domain-aplikasi>` dan `ADDITIONAL_REDIRECT_URLS` dengan `https://<domain-aplikasi>/**`.

Jaringan OCI: buka ingress TCP 80 dan 443 di security list VCN **dan** di iptables instance (image Ubuntu OCI menolak semuanya selain 22 secara bawaan).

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
   - `DEPLOY_PLATFORM`: `linux/arm64` bila server ARM. Kosong berarti `linux/amd64`.
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, dan opsional `NEXT_PUBLIC_SENTRY_DSN`. Nilai ini tertanam di bundel browser, jadi bukan rahasia.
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
