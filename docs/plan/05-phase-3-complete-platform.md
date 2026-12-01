# Phase 3 — Platform Lengkap & Monetisasi

**Status:** Draf Rencana untuk Diskusi & Persetujuan User — 2026-11-30  
**Referensi Utama:** [PLAN.md](../PLAN.md) · [BRIEF.md](../BRIEF.md) · [SPEC.md](../SPEC.md) · [DECISIONS.md](../DECISIONS.md)  
**Target Pembaca:** Founder/Owner & Agentic/Human Engineering Workers (`writing-plans` + `/tdd` + `/implement-spec`)

> **Catatan Eksekusi:** Dokumen ini adalah rencana pengembangan. **Jangan** memodifikasi kode aplikasi sebelum Decision Gate terkait disetujui user. Saat eksekusi dimulai, ikuti alur TDD task-by-task dengan checkbox (`- [ ]`).

## Daftar Isi
1. Global Constraints
2. Fondasi: M-19 storage & modul
3. 3.1 Moodboard
4. 3.2 Seserahan & Seragam
5. 3.3 Editor Undangan Berbasis Blok
6. 3.4 Asisten AI Kontekstual
7. 3.5 Suite Pasca-Acara
8. 3.6 Billing & Paywall
9. Urutan & Dependensi
10. Review Focus

---

## 1. Global Constraints

- Prasyarat: Phase 2 selesai; infra sudah di tahap Phase 3 pada [01](./01-infrastructure-and-ops.md) (R2 **wajib** untuk album; review D-031).
- Aturan SQL/RLS, wrapper RPC, dan UU PDP di [02](./02-architecture-and-security.md). Aturan TDD/CI di [07](./07-quality-cicd-and-golive.md).
- Platform tidak memegang dana tamu (D-022). Tagihan hanya untuk paket/add-on milik pengguna.
- Setiap bucket/prefix baru **harus** didaftarkan ke konstanta pusat `WEDDING_STORAGE_BUCKETS` agar ikut hapus-wedding dan GC.

---

## 2. Fondasi — M-19 `storage_and_modules_ext.sql`

- Perluas regex `private.storage_object_access` ke `registry|seserahan|moodboard|album`; perluas `PHASE_ONE_MODULE_KEYS` dan `private.valid_permissions` bila DG-15 memutuskan key baru.
- **Keputusan untuk user (DG-15):** petakan modul `seragam`, `terima-kasih`, `asisten` ke 10 key izin yang ada atau tambah key baru.
- [ ] pgTAP: path tiap modul baru diizinkan untuk anggota berhak dan ditolak untuk tenant lain dan `anon`.

## 3. Phase 3.1 — Moodboard & Palet ke Tema (F-18, M-20 `moodboards.sql`)

`moodboards`, `moodboard_images` (di `wedding-files`, modul `moodboard`). Ekstraksi palet warna dari gambar (di klien atau server ringan), tombol terapkan ke `invitations.theme`.
- [ ] RBAC ganda: `moodboard: edit` **dan** `invitation: edit` untuk menerapkan palet; tes bahwa salah satu saja ditolak.
- [ ] Vitest ekstraksi palet (gambar fixture); pgTAP RLS.

**Penerimaan:** menerapkan palet memperbarui tema dan membatalkan cache `/u/[slug]` lewat `updateTag`.

## 4. Phase 3.2 — Seserahan & Seragam (F-19, M-21 `seserahan_and_uniforms.sql`)

`seserahan_items` (tautan opsional ke `budget_items`, RBAC ganda `seserahan: edit` + `budget: edit`) dan `uniform_people` (`/seragam`). Foto lewat `wedding-files`.
- [ ] pgTAP: FK komposit, penautan anggaran butuh dua izin.
- [ ] UI + `messages/id.json`; dokumentasikan pemetaan key (DG-15).

## 5. Phase 3.3 — Editor Undangan Berbasis Blok (F-20)

Tanpa migrasi DB: memakai `invitations.sections` (D-013). Drag-and-drop urutan, tambah/sembunyi/ubah blok, tema dan font kustom, template premium (`invitation.premium_templates`).
- [ ] Zod per tipe blok di server; tolak blok tak dikenal.
- [ ] Tes pembatalan cache segera (`updateTag`) dan tes bahwa blok `visible:false` tidak dirender ke tamu.
- [ ] Aksesibilitas: urutan lewat keyboard, bukan hanya drag.
- [ ] Gating template premium di server (jangan hanya UI); ingat jebakan watermark terbalik.

**Penerimaan:** paket free tidak dapat menyimpan template premium lewat panggilan langsung.

## 6. Phase 3.4 — Asisten AI Kontekstual (F-21, M-22 `ai_assistant.sql`)

`ai_threads`, `ai_actions` (`pending` dengan diff sebelum/sesudah). Panel geser (bila memakai parallel route `@assistant` wajib `default.tsx`).
- AI membaca data lewat **sesi RLS user**, jadi konteks otomatis mengikuti izin kolaborator. Tulis hanya setelah user menyetujui diff dan diterapkan di bawah sesi user (D-021).
- [ ] Tes: kolaborator tanpa `budget` tidak mendapat data anggaran di konteks.
- [ ] Tes: tidak ada jalur `service_role` ke data wedding dari rute AI.
- [ ] Kuota `ai_usage` ditegakkan; Sentry tanpa isi prompt/respons.

**Penerimaan:** tindakan `pending` tidak mengubah data sampai disetujui; kedaluwarsa bila basi.

## 7. Phase 3.5 — Suite Pasca-Acara (F-22, M-23a `post_event_album_thankyou.sql`)

- **Album bersama:** `album_photos` (`status='pending'` moderasi, `consent_given`, `consent_at`), `POST /api/public/album` menerbitkan signed upload URL ke R2/S3. Syarat: checkbox persetujuan UU PDP tidak tercentang bawaan, ditolak server bila false; entitlement `album.enabled`; **kuota foto dan storage** (kunci baru di `plans`); kompresi gambar di klien; HTML/SVG ditolak; Turnstile + rate limit (jaringan venue berbagi IP).
- **Terima kasih:** `thank_you_messages` dan `/terima-kasih` via `wa.me`.
- **Laporan akhir** PDF; UI arsip/batal arsip baca-saja (guard `weddings_guard` sudah ada).
- [ ] Tes: foto tanpa persetujuan ditolak; foto `pending` tidak tampil publik; kuota terlampaui ditolak.
- [ ] Tes: hapus wedding menghapus objek album di R2 (cakupan GC).
- [ ] Beban: 100 unggahan dari satu IP venue tidak diblokir oleh limit yang salah.

## 8. Phase 3.6 — Billing, Add-On & Paywall (F-23, M-23b `billing_and_paywall.sql`)

`orders`, `payment_events` (kunci event unik), `addons`; `/harga`; `src/lib/payments/` (nyata + palsu).
- `POST /api/webhooks/payment`: verifikasi signature (Midtrans SHA-512 atau token/HMAC Xendit), idempoten, tolak regresi status (`paid` → `pending`), hitung ulang `weddings.plan` dan `limits` **di server**, tulis `audit_logs`.
- Ganti default `create_wedding` dari `'beta'` ke `'free'`, dengan kebijakan grandfathering beta.
- **Keputusan Terkunci (DG-07):**
  - **Payment Gateway:** **Midtrans** (direkomendasikan & dipilih untuk usaha pribadi/perorangan — resmi menerima akun Individu cukup KTP + NPWP pribadi untuk QRIS 0,7%/0% ≤ Rp100rb, GoPay, dan Virtual Account Rp4.000; sedangkan Xendit per kebijakan resmi 2026 mewajibkan badan hukum PT/CV). Abstraksi `src/lib/payments/` (D-020) tetap disiapkan agar bisa pindah/tambah Xendit jika nanti naik kelas ke PT Perorangan/PT. Mulai pendaftaran KYC Midtrans sejak awal Phase 2/3.
  - **Nasib wedding `beta`:** *Grandfathering* — wedding yang dibuat selama masa beta tetap mendapat fitur paket beta gratis seumur hidup wedding tersebut; wedding baru setelah paywall aktif otomatis mulai di paket `free`.
  - **Baseline kuota & harga awal (dapat disesuaikan sebelum G3):** Paket `paid` one-time per wedding (mis. Rp149.000–Rp199.000) dengan kuota album 500 foto / 2 GB R2; add-on ekstra storage/AI tersedia terpisah.
- [ ] Tes: webhook palsu ditolak; replay tidak menggandakan; urutan terbalik tidak menurunkan status.
- [ ] Tes: klien tidak bisa mengubah `plan`/`limits` (sudah dijaga `weddings_guard`).
- [ ] Gerbang: sandbox gateway lulus sebelum produksi; kebijakan refund dan pajak ditinjau.

**Penerimaan:** pembayaran sandbox menaikkan paket dan limit dalam satu transaksi; kegagalan jaringan tidak meninggalkan status setengah jadi.

---

## 9. Urutan & Dependensi

```mermaid
flowchart LR
  F[M-19 fondasi] --> M[3.1 Moodboard]
  F --> S[3.2 Seserahan]
  M --> E[3.3 Editor blok]
  F --> A[3.5 Album]
  F --> I[3.4 Asisten AI]
  B[3.6 Billing] --> A
```

Billing sebaiknya selesai (atau minimal sandbox) sebelum album dibuka karena album memerlukan kuota berbayar. Mulai proses KYC gateway sejak awal Phase 3 (atau Phase 2) karena lead time.

## 10. Review Focus

1. Webhook pembayaran palsu/replay/urutan → tes idempoten dan signature.
2. Album tanpa persetujuan atau melebihi kuota → tes server.
3. Asisten AI membocorkan data di luar izin kolaborator → tes konteks per peran.
4. Regex storage tidak diperluas → album/moodboard gagal unggah (tes M-19).
5. Beta grandfathering salah → tes migrasi untuk wedding lama.
