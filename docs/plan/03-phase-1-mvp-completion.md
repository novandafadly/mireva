# Phase 1 — Penyelesaian MVP (Pre-1.5, Stabilisasi, Modul 1.5–1.9)

**Status:** Draf Rencana untuk Diskusi & Persetujuan User — 2026-11-30  
**Referensi Utama:** [PLAN.md](../PLAN.md) · [BRIEF.md](../BRIEF.md) · [SPEC.md](../SPEC.md) · [DECISIONS.md](../DECISIONS.md)  
**Target Pembaca:** Founder/Owner & Agentic/Human Engineering Workers (`writing-plans` + `/tdd` + `/implement-spec`)

> **Catatan Eksekusi:** Dokumen ini adalah rencana pengembangan. **Jangan** memodifikasi kode aplikasi sebelum Decision Gate terkait disetujui user. Saat eksekusi dimulai, ikuti alur TDD task-by-task dengan checkbox (`- [ ]`).

## Daftar Isi
1. Global Constraints
2. Pre-1.5 Gate & Stabilisasi (PRE-01, PRE-02, M-07)
3. Modul 1.5 Vendor (M-08)
4. Modul 1.6 Tamu & Sesi (M-09)
5. Modul 1.7 Undangan & RSVP (M-10, M-11)
6. Modul 1.8 Check-in Hari H & Crew PWA (M-12)
7. Modul 1.9 Hardening & Kesiapan Peluncuran (M-13)
8. Review Focus

---

## 1. Global Constraints

- Sudah selesai: modul 1.0–1.4 (auth, wedding + anggota, perencanaan, anggaran, pembayaran, lampiran) dengan migrasi `M-01`..`M-06` (terakhir `20261129000200_budget_limits.sql`) dan 14 berkas pgTAP.
- Aturan lintas modul ada di [02-architecture-and-security.md](./02-architecture-and-security.md) bagian 3 (D-026, FK komposit, wrapper RPC `public`). Aturan TDD dan CI di [07-quality-cicd-and-golive.md](./07-quality-cicd-and-golive.md).
- **Urutan TDD per tugas:** tulis tes gagal → jalankan (`pnpm test` / `pnpm test:db`) dan pastikan **gagal** → implementasi minimal → jalankan dan pastikan **lulus** → `pnpm typecheck && pnpm lint` → commit kecil.
- Tidak boleh ada kunci/secret, IP, atau nama host di repo. Semua teks UI lewat `messages/id.json` dan `{brand}`.
- `pnpm test:db` hanya untuk Postgres lokal/CI, **tidak pernah** prod.
- Nama migrasi memakai urutan kanonik `M-07`..`M-13`; timestamp asli ditentukan saat implementasi.

---

## 2. Pre-1.5 Gate & Stabilisasi

### 2.1 Gate keputusan (**Keputusan untuk user**)
- [ ] **DG-02** Pilih desain UI final: PR #9 ("Pasar Bunga", CI gagal di Prettier) vs PR #10 ("Kertas & Daun", sekaligus membawa `Dockerfile`, `output: "standalone"`, penghapusan `vercel.json`, deploy SSH, dan draf `D-032`). Tutup/rebase PR usang (#2, #5, #8). Rekomendasi: pilih satu, jangan merge keduanya; pisahkan bagian hosting PR #10 dari bagian UI agar DG-01 tidak terkunci diam-diam.
- [ ] **DG-03** Konfirmasi brand "Mireva", tagline, domain app, subdomain API; isi `src/config/brand.ts`.
- [ ] **DG-01** Topologi hosting (lihat [01](./01-infrastructure-and-ops.md)).
- [ ] **DG-12** Perilaku `/app` bila hanya satu wedding (redirect otomatis vs daftar).

### 2.2 Stabilisasi 1.0–1.4 (PRE-02)

| # | Tugas | File utama | Tes |
|---|---|---|---|
| 1 | Generate `database.types.ts` dan tambah cek drift di CI | `src/lib/supabase/database.types.ts`, `.github/workflows/ci.yml` | CI gagal bila types berubah tanpa commit |
| 2 | Isi `supabase/seed.sql` modular | `supabase/seed.sql` | `pnpm db:reset` sukses |
| 3 | Perbaiki `display_name` > 120 karakter (partnerA+B bisa 163) | `src/features/onboarding/schema.ts`, `src/features/weddings/actions.ts` | Vitest batas 120 |
| 4 | Guard abuse `create_wedding` (batas wedding per user) — **M-07** | migrasi baru + `100_create_wedding_plan.test.sql` | pgTAP: wedding ke-N+1 ditolak |
| 5 | Perbaiki redirect: `?lanjut=` di proxy, `acceptInvite` → `/dasbor`, `auth/callback` pakai `siteUrl()` | `src/lib/supabase/proxy.ts`, `src/app/auth/callback/route.ts` | Vitest redirect |
| 6 | `requireUser(nextPath)` di `budget/actions.ts` dan `updatePassword` | `src/features/budget/actions.ts`, `src/features/auth/actions.ts` | Vitest |
| 7 | `import "server-only"` di `tokens.ts` | `src/lib/tokens.ts` | build lulus |
| 8 | Tambah `error.tsx`, `global-error.tsx`, `not-found.tsx` | `src/app/...` | tes render |
| 9 | Tes paritas entitlement TS↔SQL (`plans` seed) | `src/lib/entitlements.test.ts` | Vitest membaca seed |
| 10 | Dasbor: gating `canView('planning')`, revalidasi `/dasbor` dari checklist, salin copy `hasPayments` yang menyesatkan | `src/app/app/w/[weddingId]/dasbor/page.tsx`, `src/features/checklist/actions.ts`, `messages/id.json` | Vitest/RTL |
| 11 | Hubungkan `rundown_items.pic_member_id` | fitur rundown | pgTAP + Vitest |
| 12 | `/pengaturan` inti: metadata wedding, arsip/batal arsip, hapus owner ke-2; rute `/privasi` dan `/syarat` | `src/app/app/w/[weddingId]/pengaturan`, `src/app/(legal)` | tes render + a11y |

**Kriteria penerimaan:** `pnpm lint && pnpm typecheck && pnpm test && pnpm build` hijau; `pnpm test:db` hijau di lokal/CI; tidak ada PR usang tersisa.

---

## 3. Modul 1.5 — Vendor (F-08, M-08 `vendors_and_attachments_ext.sql`)

**Skema:**
- `vendors`: `category_id` + FK komposit ke `budget_categories (id, wedding_id)`; `name`, kontak, `status in ('survey','negotiation','dp','paid','cancelled')`, `notes`, `rating smallint check (1..5)` (privat), `unique (id, wedding_id)`.
- `vendor_offers`: FK komposit ke `vendors`, `package_name`, `price bigint check (>= 0 and <= 1e12)`, `inclusions`, `notes`, `is_selected`.
- Tambah `budget_items.vendor_id` dan `payments.vendor_id` dengan FK komposit `on delete set null (vendor_id)` + indeks.
- Perluas lampiran: `attachments.entity_type in ('checklist_item','vendor')`, `private.attachment_module` (`vendor` → `vendors`), `private.attachments_check` (kunci `vendors ... for share`), trigger hapus metadata saat vendor dihapus.
- RLS: `vendors`/`vendor_offers` view/edit via `private.has_access(wedding_id,'vendors',...)`. Memilih penawaran dan menautkan ke anggaran/pembayaran butuh **`vendors: edit` dan `budget: edit`**.

**Rute:** `/vendor`, `/vendor/[vendorId]`, `/vendor/bandingkan`.

**Tugas TDD:**
- [ ] pgTAP `140_vendors.test.sql`: matriks peran, FK lintas-tenant gagal `23503`, hapus vendor melepas `vendor_id`, `anon` ditolak, wedding arsip menolak tulis.
- [ ] pgTAP lampiran vendor: entity tidak ada → `attachment_entity_not_found`.
- [ ] Generalisasi `src/features/attachments/{schema,queries,actions}.ts` (hapus hardcode `checklist_item`/`planning`); Vitest.
- [ ] `src/features/vendors/{schema,actions,queries}.ts` + Server Actions CRUD; Vitest validasi Zod.
- [ ] `deleteVendor` mengumpulkan path Storage **sebelum** hapus, lalu `removeObjects()`.
- [ ] UI list, detail, banding; salin ke `messages/id.json`.
- [ ] Alur pilih penawaran → isi `budget_items.vendor_id` → buat jadwal pembayaran (`dp`/`termin`/`pelunasan`).

**Penerimaan:** collaborator hanya `vendors: edit` bisa mengubah vendor tetapi tidak bisa menautkan ke anggaran; rating tidak muncul di ekspor ke tamu/crew.

---

## 4. Modul 1.6 — Tamu & Sesi (F-09, M-09 `guests_and_sessions.sql`)

**Skema:** `create extension pg_trgm`; `guest_groups (unique (wedding_id,name))`; `guests` (`name_normalized` dan `phone_normalized` diisi trigger, `phone` opsional, `category`, `side`, `pax_quota >= 1`, `notes`, `invite_token` unik, `qr_token` unik — dua token 128-bit terpisah, `source in ('manual','import','walk_in')`, `sent_at`, `opened_at`, indeks `(wedding_id,name_normalized,phone_normalized)`, `(wedding_id,group_id)`, `(wedding_id,side)`, GIN trigram); `guest_sessions` (PK `(guest_id,event_session_id)`, FK komposit). `event_sessions` sudah ada; modul ini menambah UI `/acara`.
- Trigger `guests.max`: kunci baris `weddings FOR UPDATE`, **lewati** `source='walk_in'`, error `limit_exceeded:guests.max`.
- View `guest_status` (`security_invoker = true`) dibuat dasar di sini (`sent`/`opened`/`not_sent`), lalu `create or replace` di M-11 dan M-12.
- **Keputusan untuk user:** DG-08 (hitung `side='both'`, row vs total `pax_quota`), DG-09 (agregasi status multi-sesi).

**Tugas TDD:**
- [ ] pgTAP `150_guests.test.sql`: normalisasi nomor `+62`, duplikat ditandai (bukan diblokir), limit `guests.max` termasuk pengecualian walk-in, FK tenant, `anon` ditolak.
- [ ] Vitest `src/lib/guests/normalize.ts` (nama, telepon).
- [ ] Impor CSV (Papa Parse) dan Excel (ExcelJS, dimuat lazy): alur pilih file → petakan kolom → validasi per baris → deteksi duplikat (DB + dalam file) → pilih skip/simpan → Server Action memvalidasi ulang dan insert **atomik**. File mentah tidak pernah diunggah (D-017).
- [ ] UI `/tamu`, `/tamu/grup`, `/tamu/impor`, `/acara`; pencarian trigram; rotasi token.
- [ ] Peringatan kuota per pihak memakai `guest_quota_groom/bride` yang sudah ada.

**Penerimaan:** impor 500 baris selesai < 5 detik di perangkat menengah; baris ke-501 pada paket free ditolak utuh (atomik).

---

## 5. Modul 1.7 — Undangan Digital & RSVP (F-10, M-10 + M-11)

**M-10 `rate_limits.sql`** (ditarik dari 1.9): `private.rate_limits`, `private.hit_rate_limit`, `private.prune_rate_limits`, wrapper `public` untuk `service_role`; `src/lib/rate-limit.ts`.

**M-11 `invitations_and_rsvp.sql`:** `invitations` (1 per wedding; `slug citext` regex 3–40 karakter + blocklist reserved, `template_key`, `status`, `theme`, `sections jsonb` berformat `{id,type,visible,data}`, `rsvp_deadline`, `wa_message_template`), `rsvps` (unik `(guest_id,event_session_id)`, aturan `declined ⇒ pax 0`), `guest_messages` (≤ 500 karakter, `is_hidden`), bucket publik `invitation-media` (hanya gambar, tanpa HTML/SVG), RPC `submit_rsvp` dan `mark_invitation_opened` (hanya `service_role`).

**Rute:** `/undangan`, `/undangan/pratinjau`, `/undangan/kirim`, publik `/u/[slug]?to=`, API `POST /api/public/rsvp` dan `/api/public/opened`.

**Tugas TDD:**
- [ ] pgTAP: `submit_rsvp` menolak token salah, lewat deadline, `pax > pax_quota`, sesi yang tidak diundang; `mark_invitation_opened` idempoten; `rsvps` tidak bisa ditulis klien.
- [ ] Vitest integrasi Route Handler (Supabase lokal): rate limit per IP dan per token, `Cache-Control: no-store`.
- [ ] ≥ 5 template **orisinal** di `src/invitation/templates/`; validasi Zod per tipe blok.
- [ ] `/u/[slug]`: `'use cache: remote'` + `cacheTag('invitation:'+slug)`, `updateTag` saat owner menyimpan, slot tamu personal di `<Suspense>`; tanpa `?to=` tidak ada form RSVP dan QR. Header `Referrer-Policy`/`noindex` sudah ada; tetap di luar `proxy.ts`.
- [ ] Watermark lewat `hasWatermark()` (lihat dok 02).
- [ ] `wa.me` per tamu; klik menyetel `sent_at`; teks UI menyatakan "dikirim" = tautan diklik.
- [ ] Amplop digital hanya menampilkan rekening/QRIS (D-022); musik tidak autoplay (D-014; **Keputusan untuk user** DG-10).
- [ ] `images.remotePatterns` untuk domain Storage; PWA Serwist Turbopack-native dengan manifest dari `brand`.
- [ ] Kartu ringkasan RSVP di `/dasbor`.

**Penerimaan:** Lighthouse mobile `/u/[slug]` ≥ 85; satu RSVP per sesi; QR hanya tampil bila hadir ≥ 1 sesi.

---

## 6. Modul 1.8 — Check-in Hari H & Crew PWA (F-11, M-12 `event_day_checkin.sql`)

**Prasyarat infra:** aktifkan `realtime` (lihat OPS-02 di [01](./01-infrastructure-and-ops.md)).

**Skema:** `crew_access` (`token_hash`, `pin_hash` scrypt, `expires_at`, `failed_attempts`, `locked_until`), `crew_devices` (`session_token_hash`), `checkins` (`received_at` default `now()`, `client_op_id` unik, indeks unik parsial `(guest_id,event_session_id) where voided_at is null`, `voided_at/by`), `gifts` (`kind`, `amount ≤ 1e12`, `source`, `client_op_id`), RPC `crew_check_in` (idempoten, walk-in, duplikat → `{status:'duplicate', existingCheckin}`), publikasi Realtime untuk `checkins`/`rsvps`.

**Rute:** owner `/hari-h`, `/hari-h/crew`; crew `/crew/[token]`, `/scan`, `/cari`, `/tamu-baru`, `/gladi` (100% lokal); API `POST /api/crew/session`, `GET /api/crew/guests?since=`, `POST /api/crew/checkins`.

**Tugas TDD:**
- [ ] pgTAP: duplikat ditolak oleh indeks parsial, `client_op_id` idempoten, void hanya owner, hanya `voided_*` yang bisa diubah, walk-in tidak terkena `guests.max`, `pax_actual > pax_quota` diterima dengan peringatan.
- [ ] Vitest: PIN salah ke-5 mengunci 15 menit; PIN benar mereset; `expires_at` lewat atau `revoked_at` ditolak; `scrypt` tidak jalan sebelum cek rate limit.
- [ ] Crew PWA: IndexedDB (daftar tamu + antrean `client_op_id`), pencarian lokal instan, sinkron batch dan delta pull tiap beberapa detik, mode gladi tanpa panggilan server.
- [ ] Dasbor owner Realtime dengan RLS sesi user.
- [ ] **Keputusan untuk user:** DG-11 (token sesi crew di IndexedDB vs cookie HttpOnly; fallback `expires_at` tanpa `event_sessions`).
- [ ] Playwright: alur crew PIN → scan → dasbor owner bertambah.

**Penerimaan:** antrean offline 50 item tersinkron tanpa duplikat saat koneksi kembali; perangkat kedua melihat check-in perangkat pertama dalam satu siklus delta.

---

## 7. Modul 1.9 — Hardening & Kesiapan Peluncuran (F-12, M-13 `audit_logs_and_hardening.sql`)

- `audit_logs` append-only (`actor_type`, `actor_id`, `action`, `entity_type`, `entity_id`, `meta`), tanpa `updated_at`; `select` hanya `private.is_owner`; penulisan dari server (`service_role`, `after()` bila tidak memblokir).
- `/pengaturan` lengkap: ekspor data (JSON/CSV) dan **hapus permanen** (hapus objek Storage dahulu, lalu `DELETE weddings`, lalu audit).
- GC objek yatim + prune `rate_limits` terjadwal.
- Halaman `/` final, `/privasi`, `/syarat`.
- Header keamanan dan CSP (dok 02), audit cakupan rate limit atas seluruh `/api/public/*` dan `/api/crew/*`.
- Lighthouse CI, `axe-core`, 3 alur Playwright (onboarding, RSVP tamu, check-in crew).

**Penerimaan:** daftar periksa MVP di [07](./07-quality-cicd-and-golive.md) bagian Gate "MVP Beta" terpenuhi.

---

## 8. Review Focus

1. **FK lintas-tenant:** pgTAP memasukkan ID dari wedding lain di setiap tabel baru.
2. **Duplikat check-in dan idempoten offline:** tes konkurensi dua perangkat dengan `client_op_id` berbeda.
3. **`private` tidak terekspos:** semua RPC service lewat wrapper `public`, grant ke `service_role` saja.
4. **Hapus wedding dan objek yatim:** tes hapus penuh memastikan nol objek tersisa di tiga bucket.
5. **Cache `/u/[slug]` basi:** tes bahwa `updateTag` menampilkan perubahan owner dan bahwa data personal tidak masuk cache bersama.
