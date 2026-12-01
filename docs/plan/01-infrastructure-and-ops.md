# Infrastruktur & Operasi (Infra, Observability, Backup/DR, Skala)

**Status:** Draf Rencana untuk Diskusi & Persetujuan User — 2026-11-30  
**Referensi Utama:** [PLAN.md](../PLAN.md) · [BRIEF.md](../BRIEF.md) · [SPEC.md](../SPEC.md) · [DECISIONS.md](../DECISIONS.md)  
**Target Pembaca:** Founder/Owner & Agentic/Human Engineering Workers (`writing-plans` + `/tdd` + `/implement-spec`)

> **Catatan Eksekusi:** Dokumen ini adalah rencana pengembangan. **Jangan** memodifikasi kode aplikasi sebelum Decision Gate terkait disetujui user. Saat eksekusi dimulai, ikuti alur TDD task-by-task dengan checkbox (`- [ ]`).

## Daftar Isi
1. Baseline & audit live (INF-01)
2. Hardening `infra/supabase/*` (INF-02)
3. Topologi hosting — Keputusan untuk user (INF-03)
4. Environment: local / staging / prod (INF-04)
5. Observability & alerting (INF-05)
6. Backup & Disaster Recovery (INF-06)
7. Jalur skala infrastruktur (INF-07)
8. Anggaran memori & Review Focus

---

## 1. Baseline & Audit Live (INF-01)

**Yang sudah ada (pernyataan user):** domain, VPS, nginx + SSL, Supabase self-hosted di OCI. Selain itu **belum ada**. User mengaku lupa detail, jadi kondisi live **belum terverifikasi** dari repo.

**Yang terverifikasi dari repo:** `infra/supabase/` berisi `install.sh`, `compose.mireva.yml`, `nginx-site.conf`, `firewall.sh`, `backup.sh`, `set-env.sh`, `README.md`. Supabase dipatok ke satu commit upstream (D-031): Postgres 17, Auth, PostgREST, Storage, gateway Envoy. Studio, Realtime, imgproxy, Functions, dan pooler nonaktif (profile).

**Tugas (dikerjakan user, hanya-baca):**
- [ ] Jalankan runbook audit: versi OS, `docker compose ps`, `docker stats --no-stream`, `free -h`, `df -h`, `iptables -S DOCKER-USER`, `ss -tlnp` (pastikan Postgres hanya loopback), `nginx -T`, `certbot certificates`, cron/timer aktif, isi direktori backup.
- [ ] Catat hasil di catatan privat (bukan di repo publik): spesifikasi VM (shape, RAM, OCPU), jumlah VM (1 atau 2), region, status PAYG, ada/tidaknya budget alert.
- [ ] Baca `exp` dari `ANON_KEY_ASYMMETRIC` live. Skrip upstream menandatangani kunci selama 5 tahun, jadi catat tanggal kedaluwarsa di kalender.

**Kriteria penerimaan:** semua baris checklist terisi; keputusan DG-01 diambil berdasarkan data, bukan ingatan.

**Fakta penting:** shape OCI `AMD Micro` (1 GB RAM) **tidak muat** menjalankan stack ini. Hanya shape Ampere A1 Flex (disarankan ≥ 8 GB RAM) yang realistis untuk prod + staging.

---

## 2. Hardening `infra/supabase/*` (INF-02)

Setiap temuan punya ID `SEC-`/`OPS-` agar bisa dilacak. Semua perubahan file di bawah dilakukan **saat eksekusi**, bukan sekarang.

| ID | Temuan | Perbaikan | Verifikasi |
|---|---|---|---|
| SEC-01 | `proxy_pass` ke gateway lewat HTTP polos; `firewall.sh` tanpa `ip6tables` | Tunnel terenkripsi VPS↔OCI (WireGuard `/30`) atau bind loopback; tambah aturan `ip6tables` | `curl` dari luar ke port gateway ditolak; trafik antar-VM terenkripsi |
| SEC-02 | Server Action memanggil GoTrue dari satu IP egress, jadi limit 30 req/5 menit dipakai bersama semua user | Lihat DG-05: auth dari browser + Turnstile, atau header proxy tepercaya | Uji 40 login gagal dari satu IP tidak mengunci user lain |
| SEC-03 | OCI belum ada pagar biaya | PAYG + budget alert kecil (mis. \$1) | Alert email sampai |
| SEC-04 | Envoy mencatat query string (token signed URL / verify bocor ke log), CORS wildcard | Mount `lds.template.yaml` override: log tanpa query, CORS dibatasi ke origin app | `grep` log tidak menemukan `token=`; preflight dari origin asing ditolak |
| SEC-05 | `backup.sh` menyalin `.env` polos; `install.sh` `chmod -R a+rX volumes` | Enkripsi `.env` (`age`), izin direktori `700` | Backup tidak berisi secret terbaca; `ls -l` volumes owner-only |
| SEC-06 | Nginx tanpa TLS config eksplisit, HSTS, `limit_req`, `server_tokens off` | Tambah blok 443 + header + zona `limit_req` | `ssllabs`/`curl -I` menunjukkan HSTS; burst ditolak 429 |
| SEC-07 | Sentry belum opt-out `genAI`/`databaseQueryData`, env tag salah di VPS | Lihat dok 02 | Event uji tidak berisi PII |
| SEC-08 | `install.sh` tidak set `DISABLE_SIGNUP=true`, validasi kunci hanya 7 variabel; `ci.yml` tanpa `permissions:` | Set default aman, validasi semua kunci (`SECRET_KEY_BASE`, `REALTIME_DB_ENC_KEY`, dll.), `permissions: contents: read` | Install baru gagal keras bila ada kunci kosong |
| OPS-01 | `backup.sh` tanpa `trap`, `tar` non-atomik, tanpa `pg_dumpall --globals-only`, tanpa volume `db-config`, lokal saja | Lihat bagian 6 | Restore drill lulus |
| OPS-02 | `/realtime/v1/*` jatuh ke `404` di Nginx; service `realtime` tanpa `mem_limit`/`logging` | Blok `location ^~ /realtime/v1/` dengan header `Upgrade`/`Connection`, `proxy_read_timeout 3600s`; `mem_limit: 512m`; aktifkan profile saat modul 1.8 | WebSocket tersambung; Hari-H dashboard live |
| OPS-03 | Service `studio/meta/imgproxy/functions/supavisor` tanpa batas | Tetap nonaktif; bila diaktifkan beri `mem_limit` + `logging` | `docker stats` |
| OPS-05 | Postgres belum tuning: `shm_size` 64 MB, tanpa `shared_buffers`/`max_connections` | Override `command:` + `shm_size: 256m`, parameter sesuai RAM | `SHOW` parameter; tes beban ringan |
| OPS-06 | PostgREST pool default 10 | Set `PGRST_DB_POOL` sesuai `max_connections` | Tes konkurensi |
| OPS-08 | `/api/health` hanya liveness; error Resend ditelan `catch {}` | Tambah `/api/health/ready` (cache 10 dtk), log + Sentry di catch | Matikan DB: ready gagal, health tetap ok |
| OPS-09 | `supabase/config.toml` drift dari prod: password min 6 vs 8, file limit 50MiB vs 10MiB, confirmations false, S3 protocol aktif | Samakan config lokal dengan prod | Tes `config.toml` vs compose |

**Aturan keras:** `pnpm test:db` **tidak boleh** dijalankan ke instance prod (`000_setup.test.sql` membuat skema `tests` permanen dengan fungsi `SECURITY DEFINER` yang bisa membuat user dan berpindah role). Tambahkan guard di skrip CI/npm sebelum staging dibuat.

---

## 3. Topologi Hosting — **Keputusan Terkunci** (INF-03)

> **Keputusan User (2026-12-01):** Memilih **Opsi A — VPS OCI Free Tier** untuk aplikasi + Supabase self-hosted, serta menyetujui default rekomendasi untuk modul upgrade (DG-04, DG-05, DG-06). Perubahan kode/infra baru dieksekusi setelah persetujuan final dan audit live.

| | Baseline (sekarang) | **A. Lean Self-Hosted Pro (TERPILIH)** | **B. Hybrid Vercel + data self-host** | **C. Full Managed (target skala)** |
|---|---|---|---|---|
| Aplikasi Next.js | Vercel `sin1` (asumsi `vercel.json`) | VPS OCI Free Tier, Docker `output: "standalone"`, blue-green di balik Nginx | Vercel `sin1` (butuh Pro untuk komersial) | Vercel Pro atau VPS |
| Supabase | OCI self-hosted | OCI hardening + staging + WAL/PITR | OCI hardening | Supabase Pro `ap-southeast-1` |
| Edge | Nginx + SSL | Cloudflare Free (DNS/WAF/CDN/Turnstile) | Cloudflare Free | Cloudflare |
| Media | Storage lokal (`STORAGE_BACKEND: file`) | R2 (S3) | R2 | R2 |
| Biaya tambahan | ~0 | ~0 (OCI Always Free + CF/R2 Free) | ~\$20/bln (Vercel Pro) + 0 | Supabase Pro + Vercel Pro |
| Cron | Vercel Cron (D-019) | systemd timer di VPS | GitHub Actions / QStash | Vercel Cron |
| Kelemahan | Tanpa staging, backup lokal | Operasional & single-server risk di VPS | Dua vendor, Vercel Hobby dilarang komersial | Biaya tetap lebih tinggi |

**Catatan Penting OCI Free Tier:** Saat audit live (INF-01), wajib pastikan VM OCI menggunakan shape **Ampere A1 Flex (ARM64, Always Free hingga 4 OCPU / 24 GB RAM)** — bukan AMD Micro (1 GB RAM) yang tidak muat menjalankan Supabase + Next.js. Juga wajib aktifkan **PAYG + budget alert \$1** (SEC-03) agar VM Always Free tidak terkena reklamasi idle oleh OCI.

**Modul upgrade yang dikunci (default disetujui):**
- **DG-04 Cloudflare + R2:** **Adopsi** — DNS/WAF/Turnstile gratis; R2 (free tier 10 GB, 0 egress) untuk media/album & backup off-site. Draf ADR `D-033`.
- **DG-05 Jaringan privat + rate-limit auth:** **WireGuard** (bila 2 VM; atau loopback jika 1 VM OCI) + **auth dari browser dengan Cloudflare Turnstile**. Draf ADR `D-034`.
- **DG-06 Email:** **Resend terpadu** untuk app (HTTP API) dan GoTrue (SMTP 587), plus SPF/DKIM/DMARC, sebelum `DISABLE_SIGNUP=false`.
- **DG-01:** Draf ADR `D-032` (topologi VPS OCI + `output: "standalone"` + systemd timer cron menggantikan sebagian D-019/D-031).

**Data audit live yang masih perlu dicek user sebelum eksekusi G0:**
1. Shape & RAM/OCPU VM OCI (pastikan Ampere A1 Flex) serta apakah app & Supabase di 1 VM atau 2 VM.
2. Registrar domain saat ini (untuk migrasi DNS ke Cloudflare bila belum).

---

## 4. Environment (INF-04)

| Env | Isi | Catatan |
|---|---|---|
| Local | `supabase start` (Docker), Mailpit, `seed.sql` | `config.toml` disamakan dengan prod (OPS-09) |
| Staging | Stack Supabase kedua di VM OCI (`/opt/mireva/staging`) dengan batas memori lebih kecil, app di URL terpisah | Wajib untuk uji migrasi sebelum prod; data sintetis saja |
| Prod | Stack saat ini | Migrasi hanya lewat `supabase db push` dari CI setelah lulus di staging |

**Tugas:**
- [ ] Buat `NEXT_PUBLIC_APP_ENV` (`local|staging|production`) dan pakai di Sentry (`instrumentation*.ts`), bukan `VERCEL_ENV`.
- [ ] Perluas `src/lib/env.ts` agar memvalidasi `NEXT_PUBLIC_SITE_URL`, `RESEND_API_KEY`, `EMAIL_FROM`, `CRON_SECRET`, `NEXT_PUBLIC_SENTRY_DSN`.
- [ ] Perbarui `.env.example` dengan variabel ops baru.
- [ ] Isi `supabase/seed.sql` modular (lihat dok 07).

**Kriteria penerimaan:** migrasi yang gagal di staging tidak pernah menyentuh prod; env tag Sentry membedakan staging vs prod.

---

## 5. Observability & Alerting (INF-05)

| Lapisan | Alat (usulan) | Catatan |
|---|---|---|
| Error aplikasi | Sentry v11 (`withSentryConfig`, `NEXT_PUBLIC_APP_ENV`, scrub token di URL `/gabung/`, `/crew/`, `/layar/`) | `tracesSampleRate` 0.1 sudah ada |
| Log | `pino` terstruktur dengan redaksi `email`, `phone`, `token`, `pin`, `authorization`, `cookie` | Log Envoy/Nginx tanpa query |
| Metrik host & container | `node_exporter`, `cAdvisor`, `postgres_exporter` + Grafana atau Netdata | Mulai dari Netdata bila ingin ringan |
| Uptime eksternal | Uptime Kuma atau layanan SaaS gratis memantau `/api/health/ready` dan landing | Harus dari luar VPS agar tahu bila VPS mati |
| Dead-man's switch | Backup/cron mengirim ping sukses; tidak ada ping = alert | Menutup OPS-01 "backup gagal diam-diam" |
| Alert | Telegram bot (atau email) | Batas: disk > 80%, RAM > 85%, koneksi DB > 80%, backup gagal, sertifikat < 14 hari |

**Protokol Hari-H:** H-3 cek Realtime + kapasitas; H-1 freeze deploy dan jalankan `/hari-h/kesiapan`; hari-H satu kanal darurat dengan ambang alert lebih ketat; hindari migrasi.

**Kriteria penerimaan:** mematikan container `auth` di staging memicu alert dalam ≤ 5 menit; tidak ada PII pada event Sentry uji.

---

## 6. Backup & Disaster Recovery (INF-06)

**Target (usulan, user konfirmasi):**

| Fase | RPO | RTO |
|---|---|---|
| MVP/beta | 24 jam | 4 jam |
| Phase 2–3 (berbayar) | ≤ 15 menit (WAL) | 2 jam |
| Phase 4 | ≤ 5 menit | 1 jam |

**Strategi 3-2-1:** tiga salinan, dua media, satu off-site.
1. **Lokal:** `pg_dump -Fc` harian + `pg_dumpall --globals-only` + arsip Storage + volume `db-config`.
2. **Off-site cloud A:** OCI Object Storage (WAL archiving, mis. `wal-g`, untuk PITR).
3. **Off-site cloud B:** R2 via `restic`/`rclone`, terenkripsi.
4. `.env` dienkripsi `age`, kunci privat disimpan di luar server.

**Perbaikan `backup.sh` (saat eksekusi):** `trap` untuk membersihkan `.partial`, tangani exit code `tar` saat ada upload, hapus `.partial` lama, tambah globals + `db-config`, enkripsi, ping dead-man's switch, jalankan lewat systemd timer yang di-commit.

**Restore drill (kuartalan):** pulihkan ke staging, jalankan `pnpm test:db` **di staging**, cocokkan jumlah baris tabel kunci, catat waktu aktual vs RTO.

**Kriteria penerimaan:** satu drill sukses sebelum beta publik; dokumen runbook tertulis; backup terenkripsi tidak bisa dibaca tanpa kunci.

**Risiko:** satu server berarti tanpa cadangan bila mati (D-031); backup dan data di penyedia yang sama bukan 3-2-1.

---

## 7. Jalur Skala Infrastruktur (INF-07)

| Tahap | Pemicu | Tindakan infra |
|---|---|---|
| Pre-1.5 Foundation Lock | Sebelum modul 1.5 | Audit live, hardening P0 (SEC-01/02/04/05/06/08), staging, backup off-site |
| 1.5–1.9 | Modul 1.8 dimulai | Aktifkan Realtime + proxy WS; `mem_limit`; tuning Postgres |
| Phase 2 | Ada user berbayar atau AI | R2 untuk media; systemd timer cron; pertimbangkan Supavisor |
| Phase 3 | Album + billing | R2 **wajib** untuk album; kuota storage; peninjauan D-031 |
| Migrasi ke Supabase Pro (DG-18) | ≥ 30–50 wedding berbayar/bulan, atau DB > 10 GB, atau butuh SLA akhir pekan Hari-H | Pindah ke managed; kode app cukup ganti URL + kunci + pindah data |
| Phase 4 | WO multi-klien | Beberapa replika Next.js, Redis untuk `cacheHandlers`, read replica |

---

## 8. Anggaran Memori & Review Focus

Batas saat ini (`compose.mireva.yml`): db 1024, auth 256, rest 256, storage 384, api-gw 256 = **2.176 MiB (2,125 GiB)**. Tambah Realtime 512 = **2.688 MiB**. Staging (db 512 + 4 × 192) = **1.280 MiB**. Prod + staging ≈ **3.968 MiB**; dengan OS, Docker, dan exporter perkiraan kebutuhan **~4,8–5,5 GiB**.

**Review Focus (5 risiko tertinggi):**
1. `test:db` ke prod → guard di skrip + dokumentasi; uji dengan env prod palsu harus menolak.
2. Backup tampak sukses tetapi tidak bisa dipulihkan → drill wajib, bukan opsional.
3. Realtime menembus `404` di Nginx → tes WebSocket end-to-end di staging.
4. Token bocor di log Envoy/Nginx/Sentry → `grep` otomatis di CI staging.
5. Shared-IP rate limit auth mengunci semua user → tes beban login gagal.

**Keputusan untuk user (ringkas):** DG-01, DG-04, DG-05, DG-06, DG-18, plus target RPO/RTO dan nama on-call.
