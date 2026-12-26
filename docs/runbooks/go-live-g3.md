# Runbook Go-Live Gate G3 (Komersial)

Dokumen ini merangkum syarat G3 di `docs/plan/07-quality-cicd-and-golive.md` §6 dan status Phase 3 (diperbarui 2026-12-25; posisi terkini ada di `docs/STATUS.md`). Gate adalah syarat, bukan saran: jangan mengaktifkan paywall sebelum seluruh butir bertanda "Wajib" selesai.

## 1. Status kode (selesai dan ter-merge)

| Area | Status | Bukti |
|---|---|---|
| Billing, webhook idempoten, paywall default mati | Selesai | PR #35, `docs/runbooks/billing.md`, pgTAP 260 |
| Moodboard, seserahan, seragam | Selesai | PR #36, #37 |
| Album bersama dan terima kasih | Selesai | PR #38, `docs/runbooks/album.md`, pgTAP 290 |
| Editor blok, template premium, tema dan font kustom | Selesai | PR #39, #44 |
| Asisten AI (halaman dan panel geser) | Selesai | PR #40, #46, `docs/runbooks/ai-assistant.md` |
| Laporan akhir PDF | Selesai | PR #42 |
| Beban album: 100 unggahan dari satu IP venue tidak diblokir | Selesai | pgTAP 320, tes kebijakan di `src/lib/rate-limit.test.ts` |

## 2. Butir yang menunggu keputusan atau akun pemilik (Wajib)

1. **Midtrans**: daftar akun, isi kunci server dan klien, dan arahkan webhook ke `/api/webhooks/payment`. Lulus uji sandbox sebelum kunci produksi dipakai.
2. **Harga**: konfirmasi harga paket berbayar dan add-on (baseline rencana Rp149.000 sampai Rp199.000 per wedding).
3. **Kebijakan refund dan pajak**: tentukan, lalu tulis di `/syarat`. Perlu peninjauan hukum.
4. **Legal**: perbarui `/privasi` untuk foto album (persetujuan UU PDP) dan data asisten AI.
5. **Domain dan email**: Resend dan SMTP sudah aktif di produksi (pengirim di domain utama) dan pendaftaran sudah dibuka dan diuji. Sisa: putuskan domain khusus produk dan atur DNS email (SPF, DKIM, DMARC) bila dipakai.
6. **`ANTHROPIC_API_KEY`**: tanpa kunci ini asisten memakai penyedia palsu.
7. **Penyimpanan album**: saat ini Supabase Storage. Putuskan tetap atau pindah ke R2 (D-033, DG-04). Rencana G3 menyebut R2.
8. **Pembagian template premium**: kode mengasumsikan 4 premium (`daun-botani`, `senja-terakota`, `adat-anggun`, `sinema-hangat`) dan 2 gratis (`kertas-klasik`, `minimalis-modern`). Konfirmasi.

## 3. Butir opsional yang disarankan

- **Turnstile** (CAPTCHA gratis Cloudflare) untuk unggah album tamu: isi `TURNSTILE_SECRET_KEY` dan `NEXT_PUBLIC_TURNSTILE_SITE_KEY`. Tanpa keduanya, hanya rate limit yang melindungi.
- Sentry: pastikan prompt dan respons AI tidak ikut terkirim (opt-out sudah diuji, verifikasi ulang di lingkungan produksi).

## 4. Urutan mengaktifkan paywall

1. Pastikan semua butir §2 selesai dan CI di `main` hijau (check, database, e2e).
2. Backup database sebelum migrasi apa pun. Jangan menjalankan `pnpm test:db` ke produksi.
3. Uji alur bayar penuh di sandbox Midtrans: bayar sukses, kedaluwarsa, webhook ganda, dan urutan terbalik.
4. Ubah `private.platform_settings.paywall_enabled` menjadi `true` lewat SQL oleh pemilik. Wedding yang dibuat saat beta tetap mendapat fitur beta (grandfathering).
5. Pantau pesanan dan `payment_events` selama 24 jam pertama. Rollback: set `paywall_enabled` kembali ke `false`; pesanan yang sudah dibayar tidak terpengaruh.

## 5. Beta bertahap

Satu wedding nyata dengan pengawasan, lalu 5, lalu 20, dengan evaluasi error, latensi, insiden, dan umpan balik di tiap tahap.

## Captcha di formulir akun

Formulir masuk, daftar, lupa sandi, dan kirim ulang konfirmasi menampilkan widget Turnstile hanya bila kunci situs terisi di `app.env` (`TURNSTILE_SITE_KEY`). Tanpa kunci, formulir bekerja seperti biasa dan hanya batas laju yang melindungi. Aplikasi meneruskan token ke Auth sebagai `captchaToken` dan tidak memverifikasinya sendiri, karena token hanya sekali pakai.

Captcha di GoTrue dan widget di aplikasi harus dinyalakan bersamaan. Bila GoTrue mewajibkan captcha tetapi widget belum tampil, semua orang gagal masuk. Bila widget tampil tetapi GoTrue belum menyalakan captcha, token diabaikan dan tidak ada perlindungan tambahan. Urutan aman: isi kunci situs dan kunci rahasia, nyalakan captcha di GoTrue (`GOTRUE_SECURITY_CAPTCHA_ENABLED=true`, `GOTRUE_SECURITY_CAPTCHA_PROVIDER=turnstile`, `GOTRUE_SECURITY_CAPTCHA_SECRET=<kunci rahasia>`), restart keduanya, lalu uji masuk dan daftar.

Batas laju aplikasi: 20 percobaan per menit per IP klien untuk masing-masing aksi, dan 8 per 10 menit per email (untuk masuk, per pasangan email dan IP, supaya percobaan salah dari satu sumber tidak menahan login pemilik akun dari tempat lain). Batas di sisi GoTrue diatur lewat env, misalnya:

```
GOTRUE_RATE_LIMIT_EMAIL_SENT=30
GOTRUE_RATE_LIMIT_TOKEN_REFRESH=150
```

Sesuaikan angkanya dengan lalu lintas nyata setelah gladi. Isi nilai di server, bukan di repo.

## Turnstile dan pemantau luar (catatan operasional)

- **Kunci Turnstile dibaca saat jalan.** `TURNSTILE_SECRET_KEY` dan kunci situs (`TURNSTILE_SITE_KEY`, atau `NEXT_PUBLIC_TURNSTILE_SITE_KEY`) dibaca dari env container aplikasi (`app.env`), bukan dari variabel build GitHub. Isi keduanya di `app.env` lalu restart container. Bila kunci rahasia terisi tetapi kunci situs kosong, server menolak semua token dan widget tidak tampil; `/api/health/ready` menjawab 503 dan mencatat galat supaya terlihat.
- **Pemantau luar.** Arahkan pemantau uptime dari luar server ke `https://<domain-aplikasi>/api/health/ready` dengan interval 1 sampai 5 menit dan peringatan setelah 2 kegagalan berturut-turut. Endpoint menjawab 503 bila Auth, database, atau konfigurasi Turnstile bermasalah. `/api/health` hanya cek proses dan dipakai Docker. Pemasangan pemantau milik pemilik.
