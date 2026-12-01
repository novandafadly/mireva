# Phase 2 — Differentiators

**Status:** Draf Rencana untuk Diskusi & Persetujuan User — 2026-11-30  
**Referensi Utama:** [PLAN.md](../PLAN.md) · [BRIEF.md](../BRIEF.md) · [SPEC.md](../SPEC.md) · [DECISIONS.md](../DECISIONS.md)  
**Target Pembaca:** Founder/Owner & Agentic/Human Engineering Workers (`writing-plans` + `/tdd` + `/implement-spec`)

> **Catatan Eksekusi:** Dokumen ini adalah rencana pengembangan. **Jangan** memodifikasi kode aplikasi sebelum Decision Gate terkait disetujui user. Saat eksekusi dimulai, ikuti alur TDD task-by-task dengan checkbox (`- [ ]`).

## Daftar Isi
1. Global Constraints
2. 2.1 Wishlist Kado (M-14)
3. 2.2 Template Adat & Review Manusia (M-15)
4. 2.3 Keuangan Lanjutan & Laporan (M-16)
5. 2.4 AI Pemindai Struk (M-17)
6. 2.5 Pengingat, PDF Hari-H, Kesiapan & `/status` (M-18)
7. Urutan & Dependensi
8. Review Focus

---

## 1. Global Constraints

- Prasyarat: Phase 1 selesai dan lulus gate "MVP Beta" ([07](./07-quality-cicd-and-golive.md)).
- Pola kode dan SQL mengikuti [02](./02-architecture-and-security.md): D-026, FK komposit, wrapper RPC `public` untuk `service_role`, `anon` tanpa grant.
- Platform **tidak pernah** memegang dana tamu (D-022). Konten adat/administrasi berstatus `draft`/`needs_review` sampai direviu manusia (D-023).
- Setiap tugas: tes gagal → implementasi → tes lulus → `pnpm typecheck && pnpm lint`.
- Fitur berbayar diperiksa lewat `src/lib/entitlements.ts` (`finance.advanced`, `ai.monthly_tokens`), bukan cek ad hoc.

---

## 2. Phase 2.1 — Wishlist Kado (F-13, M-14 `gift_registry.sql`)

**Skema:** `registry_items` (`mode in ('whole','group','fund')`, `target_amount`, foto di bucket yang didaftarkan ke konstanta bucket pusat), `registry_claims` (`status`, `expires_at`, `claimer_name`, `is_anonymous`). `private.claim_registry_item` memakai `SELECT ... FOR UPDATE` pada item, mengabaikan klaim kedaluwarsa saat membaca, dan menolak klaim `whole` ganda atau jumlah melebihi `target_amount`.
**Alur:** tamu klaim → owner konfirmasi → otomatis `gifts` dengan `source='registry'`. Tidak ada pembayaran lewat platform.
**Rute:** `/kado` (owner), `/u/[slug]/kado` (publik), `POST /api/public/registry/claim`.

- [ ] pgTAP: klaim ganda `whole` ditolak, jumlah `fund` tidak melebihi target, klaim kedaluwarsa tidak dihitung, konfirmasi membuat tepat satu `gifts`.
- [ ] Vitest: rate limit lebih ketat bila tanpa `invite_token` (slug + nama); Turnstile pada jalur tanpa token.
- [ ] Cron: bersihkan klaim kedaluwarsa (pakai endpoint cron 2.5).
- [ ] Perluas regex `private.storage_object_access` bila foto item disimpan di `wedding-files` (migrasi M-19).

**Penerimaan:** dua klaim bersamaan pada item `whole` menghasilkan tepat satu sukses.

## 3. Phase 2.2 — Template Adat & Review Manusia (F-14, M-15 `content_templates.sql`)

**Skema:** `content_templates` untuk 8 adat (`jawa`, `sunda`, `minang`, `batak`, `bugis`, `betawi`, `bali`, `nasional`), maksimum 2 adat per wedding, `review_status in ('draft','reviewed')`, `needs_review`, `reviewed_by`, `reviewed_at`.
**Tugas:**
- [ ] Impor konten awal sebagai `draft` dengan badge "draf, belum direviu" dan disclaimer verifikasi ke instansi (D-023).
- [ ] Integrasi wizard onboarding (pilih ≤ 2 adat).
- [ ] Alur review: konten hanya tampil sebagai `reviewed` setelah tanda tangan reviewer.
- **Keputusan untuk user (DG-13):** siapa reviewer manusia per adat dan prosesnya. Ini pekerjaan non-engineering dan bisa menjadi jalur kritis jadwal; mulai cari reviewer sejak awal Phase 2.

**Penerimaan:** tidak ada konten `draft` yang tampil tanpa badge; pgTAP memastikan klien tidak dapat mengubah `review_status`.

## 4. Phase 2.3 — Keuangan Lanjutan & Laporan (F-15, M-16 `advanced_finance.sql`)

Dikunci oleh `finance.advanced`.
**Skema:** `parties`, `budget_item_shares` (total 10.000 basis poin per item, sisa pembagian deterministik sesuai D-010), `payments.paid_by_party_id`, `contributions`, `guest_simulations` (`pax_basis='rsvp'`), `savings_goals`, `savings_deposits`.
**Fitur:** arus kas bulanan, rekap amplop/kado (`/anggaran/amplop-kado`), laporan biaya bersih Excel dan PDF.
- [ ] Vitest properti untuk `src/lib/money.ts`: jumlah bagian selalu sama dengan total, tanpa float.
- [ ] pgTAP: trigger memastikan total share = 10.000 bp; akses hanya dengan `budget` + entitlement.
- [ ] Generator PDF ringan (`@react-pdf/renderer` atau `pdf-lib`) dan `exceljs`, **tanpa Chromium** (**Keputusan untuk user** DG-16).
- [ ] Perbarui wizard onboarding untuk sumber dana.

**Penerimaan:** laporan 500 tamu dihasilkan < 10 detik di serverless; angka cocok dengan dasbor.

## 5. Phase 2.4 — AI Pemindai Struk (F-16, M-17 `ai_receipt_scans.sql`)

**Skema:** `receipt_scans`, `ai_usage` (token per permintaan, reset sesuai kebijakan).
**Arsitektur:** `src/lib/ai/` dengan provider nyata (Claude) dan palsu untuk tes (D-020). `POST /api/ai/*` memakai **sesi RLS user** (bukan `service_role`). AI tidak menulis langsung; ia menghasilkan usulan yang harus dikonfirmasi user sebelum membuat `payments` (D-021).
- [ ] Vitest dengan provider palsu: kuota `ai.monthly_tokens` habis → ditolak; batas per permintaan.
- [ ] Sentry `genAI` opt-out terverifikasi; log tidak memuat isi struk.
- [ ] Pemberitahuan UU PDP: struk dapat memuat data pribadi dan dikirim ke penyedia AI; masukkan ke `/privasi`.
- **Keputusan untuk user (DG-14):** reset kuota (kalender WIB vs 30 hari bergulir) dan kebijakan scrub PII sebelum ke LLM.

**Penerimaan:** serangan prompt injection di gambar tidak bisa membuat `payments` tanpa konfirmasi; biaya per scan dicatat.

## 6. Phase 2.5 — Pengingat, PDF Hari-H, Kesiapan & `/status` (F-17, M-18 `notifications.sql`)

- `notifications` (`dedupe_key unique`), `GET /api/cron/reminders` dengan `Authorization: Bearer <CRON_SECRET>` dibandingkan `timingSafeEqual`.
- **Pemicu cron bergantung DG-01:** systemd timer di VPS (Opsi A) atau Vercel Cron/QStash/GitHub Actions (Opsi B). Endpoint sama, hanya pemanggilnya berbeda. Bila Opsi A, tulis ADR pengganti D-019.
- Email lewat Resend; kegagalan dicatat (bukan `catch {}` kosong).
- PDF rundown dan daftar tamu alfabetis untuk dicetak; halaman panduan crew `/crew/[token]/panduan` bergambar; `/hari-h/kesiapan` (daftar periksa H-1); halaman `/status` berbasis layanan eksternal dengan kanal darurat Hari-H.
- Endpoint cron juga menjalankan prune `rate_limits`, bersih klaim kedaluwarsa, GC objek yatim.
- **Keputusan untuk user (DG-14):** notifikasi penugasan panitia instan vs harian.

- [ ] Vitest: `dedupe_key` mencegah email ganda; secret salah → 401; idempoten saat dijalankan dua kali.
- [ ] Uji staging: timer memicu endpoint dan alert dead-man's switch muncul bila berhenti.

**Penerimaan:** pengingat tidak pernah terkirim dua kali untuk kejadian yang sama.

---

## 7. Urutan & Dependensi

```mermaid
flowchart LR
  P1[Phase 1 selesai] --> A[2.5 Cron & notifikasi]
  P1 --> B[2.3 Keuangan lanjutan]
  P1 --> C[2.1 Wishlist]
  A --> C
  P1 --> D[2.2 Template adat]
  P1 --> E[2.4 AI struk]
  B --> E
```

Usulan: 2.5 (cron) lebih dulu karena dipakai fitur lain; 2.2 berjalan paralel karena jalur reviewer manusia panjang; 2.4 setelah 2.3 agar `payments` dan finansial stabil.

## 8. Review Focus

1. Race klaim wishlist → tes konkurensi `FOR UPDATE`.
2. Pembagian basis poin salah satu sen → tes properti.
3. AI menulis tanpa konfirmasi → tes bahwa tidak ada jalur tulis langsung.
4. Endpoint cron terbuka → tes secret + pembatasan asal.
5. Konten adat `draft` tampil tanpa badge → tes render.
