# Arsitektur & Keamanan (Next.js 16.4.6, Seams, Threat Model, UU PDP)

**Status:** Draf Rencana untuk Diskusi & Persetujuan User — 2026-11-30  
**Referensi Utama:** [PLAN.md](../PLAN.md) · [BRIEF.md](../BRIEF.md) · [SPEC.md](../SPEC.md) · [DECISIONS.md](../DECISIONS.md)  
**Target Pembaca:** Founder/Owner & Agentic/Human Engineering Workers (`writing-plans` + `/tdd` + `/implement-spec`)

> **Catatan Eksekusi:** Dokumen ini adalah rencana pengembangan. **Jangan** memodifikasi kode aplikasi sebelum Decision Gate terkait disetujui user. Saat eksekusi dimulai, ikuti alur TDD task-by-task dengan checkbox (`- [ ]`).

## Daftar Isi
1. Panduan stack (Next.js 16.4.6)
2. Konvensi kode & seam integrasi
3. Kontrak SQL/RLS wajib
4. Rate limiting
5. Hardening aplikasi
6. Threat model ringkas (STRIDE)
7. UU PDP: privasi, ekspor, hapus
8. Review Focus

---

## 1. Panduan Stack (ARC-01)

Repo memakai Next.js `16.4.6`, `cacheComponents: true`, `partialPrefetching: true`, Tailwind via `@tailwindcss/turbopack`, `@base-ui/react`, Zod v4, `@supabase/ssr`. Baca `node_modules/next/dist/docs/` sebelum menulis kode (aturan `AGENTS.md`). Batasan yang harus dipatuhi semua volume:

| ID | Aturan |
|---|---|
| N-01 | Dengan `cacheComponents`, jangan pakai `export const dynamic/revalidate/runtime/dynamicParams`. |
| N-02 | `params`, `searchParams`, `cookies()`, `headers()` bersifat async. |
| N-03 | Akses dinamis (cookies, waktu, acak) di dalam `<Suspense>`; panggil `io()` setelah `cookies()` bila perlu. |
| N-04 | Cache data publik: `'use cache: remote'` + `cacheTag`; invalidasi dengan `updateTag` (aksi owner) atau `revalidateTag` dua argumen. |
| N-05 | `<Activity>` mempertahankan state; reset eksplisit saat berganti entitas. |
| N-06 | `src/proxy.ts` hanya Node; matcher saat ini `/app`, `/masuk`, `/daftar`, `/atur-sandi`, `/gabung`. Tambah `/admin` di Phase 4. `/u/*` dan `/crew/*` tetap di luar matcher. |
| N-07 | Rute admin Phase 4 dilindungi `private.is_platform_admin()`. |
| N-08 | `next/image`: `remotePatterns` untuk domain Storage; `dangerouslyAllowLocalIP` hanya `development`. |
| N-09 | Serwist: pakai varian **Turbopack-native**, bukan plugin webpack. |
| N-10 | Self-host: `X-Accel-Buffering: no` untuk streaming, `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` tetap lintas replika/deploy. |
| N-11 | Parallel route `@assistant` wajib punya `default.tsx`. |
| N-12 | Multi-replika: `cacheHandlers` dengan Redis (Phase 4). |
| N-13 | Base UI, bukan Radix `asChild`. |
| N-14 | Zod v4 (`z.email()`, `z.uuid()`); `@supabase/ssr` memakai `getClaims()`. |

## 2. Konvensi Kode & Seam Integrasi (ARC-02)

- **Struktur:** `src/features/<modul>/{actions,queries,schema}.ts`, `src/lib/*` untuk util lintas modul (`money`, `dates`, `tokens`, `entitlements`, `limits`, `redirects`).
- **Brand:** hanya `src/config/brand.ts` (D-001). Nilainya masih placeholder; konfirmasi lewat DG-03.
- **Entitlement:** TS hanya lewat `src/lib/entitlements.ts`, SQL hanya lewat `private.wedding_limit()`; pertahankan tes paritas.
- **Jebakan terbalik:** `invitation.watermark` bernilai `true` di paket `free` (artinya *tampilkan* watermark) dan `false` di `paid`/`beta`. Key hilang → `can()` mengembalikan `false` sehingga watermark hilang diam-diam. Jangan panggil `assertCan(..., "invitation.watermark")`; buat helper `hasWatermark()` yang gagal-tertutup.
- **Provider abstraction (D-020):** `src/lib/email` (ada), `src/lib/ai` (Phase 2), `src/lib/payments` (Phase 3). Tiap antarmuka punya implementasi nyata + palsu untuk tes; kunci API hanya di server.
- **Seam yang harus diperluas:** `public.attachments.entity_type` (hanya `checklist_item`), `private.attachment_module()`, `private.attachments_check()`, regex `private.storage_object_access()` (hanya 6 modul Phase 1; Phase 2–3 butuh `registry|seserahan|moodboard|album`), `src/lib/supabase/database.types.ts` (belum di-generate), `PHASE_ONE_MODULE_KEYS`.
- **Brand/redirect:** `auth/callback/route.ts` memakai `request.nextUrl.origin`, sebaiknya `siteUrl()` agar benar di belakang reverse proxy.

## 3. Kontrak SQL/RLS Wajib

Setiap migrasi baru harus:
1. `revoke all` dari `public, anon, authenticated` lalu `grant` minimal ke `authenticated` (D-026). `anon` tidak pernah mendapat grant tabel/fungsi (D-005).
2. Punya `wedding_id uuid not null references public.weddings (id) on delete cascade`, indeks diawali `wedding_id`, dan `unique (id, wedding_id)` pada tabel induk.
3. Memakai FK komposit `(<fk>, wedding_id)` ke induk agar ID lintas-tenant gagal dengan `23503`. Untuk FK opsional pakai `on delete set null (<kolom>)` agar `wedding_id` tidak ikut di-null.
4. Memakai `text + check`, bukan `ENUM`; uang `bigint` dengan batas atas (D-030).
5. Fungsi `security definer` wajib `set search_path = ''`. Trigger penjaga yang bergantung pada `current_user` sengaja `security invoker`.
6. Punya satu berkas pgTAP dengan matriks peran: `anon` ditolak, anggota tanpa izin ditolak, `view` vs `edit`, wedding `archived` menolak tulis, tenant lain ditolak.
7. Fungsi RPC untuk service (`submit_rsvp`, `crew_check_in`, `hit_rate_limit`, `claim_registry_item`) tetap di skema `private`. **PostgREST tidak mengekspos `private`** (dan tidak boleh, karena helper RLS di `private` punya `EXECUTE` untuk `authenticated` dan akan menjadi oracle). Solusi: *wrapper* tipis di `public` (mis. `public.rpc_submit_rsvp`) dengan `revoke ... from public, anon, authenticated; grant execute ... to service_role`. Ini wajib dicatat di migrasi M-10/M-11/M-12 agar tidak muncul error `PGRST106`.

## 4. Rate Limiting

Fondasi: `private.rate_limits (key, window_start, count)` + `private.hit_rate_limit(key, limit, window)` dan pembungkus `src/lib/rate-limit.ts` (D-016), ditarik maju ke modul 1.7. Usulan awal (disetel ulang dengan data nyata):

| Endpoint | Kunci | Batas awal |
|---|---|---|
| `POST /api/public/rsvp` | IP, token | 10/menit per IP, 5/menit per token |
| `POST /api/public/opened` | IP, token | 30/menit per IP, 3/menit per token |
| `POST /api/crew/session` | IP, link | 10/menit per IP; PIN: 5 salah → kunci 15 menit |
| `GET /api/crew/guests` | device | batas longgar (jaringan venue berbagi satu IP, jadi **jangan** limit per IP) |
| `POST /api/crew/checkins` | device | batas ukuran batch (mis. ≤ 200 item) |
| `POST /api/public/registry/claim` | IP, slug | lebih ketat + Turnstile bila tanpa token |
| `POST /api/public/album` | IP, slug | Turnstile + batas ukuran/jumlah |
| `POST /api/webhooks/payment` | — | verifikasi signature, bukan rate limit |

Pruning: `private.prune_rate_limits()` dijalankan terjadwal (lihat dok 07). Hindari `scrypt` PIN sebelum cek rate limit.

## 5. Hardening Aplikasi

**Tugas (modul stabilisasi/1.9):**
- [ ] Header global di `next.config.ts`: HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, CSP bertahap (mulai `Report-Only`), `Permissions-Policy` (`camera=(self)` hanya di `/crew/*`).
- [ ] `X-Robots-Tag: noindex, nofollow` untuk `/crew`, `/gabung`, `/layar`, `/app`; `/u/*` sudah ada.
- [ ] Sentry: `genAI`/`databaseQueryData` dimatikan, `beforeSend` menghapus token di path/query.
- [ ] `import "server-only"` di `src/lib/tokens.ts`.
- [ ] `fileNameSchema` menolak karakter kontrol dan pemisah path (cegah header injection saat `download:`).
- [ ] `updatePassword` memanggil `requireUser("/atur-sandi")`; `budget/actions.ts` meneruskan `nextPath`.
- [ ] `src/lib/supabase/proxy.ts`: hormati `?lanjut=` lewat `safeNextPath`.
- [ ] Guard jumlah wedding per user dan panjang `display_name` di `create_wedding` (M-07).
- [ ] Turnstile di form daftar/masuk bila DG-05 memilih auth dari browser.

**Kriteria penerimaan:** `curl -I` ke halaman publik menunjukkan header; tes unit untuk `safeNextPath`, `fileNameSchema`, `hasWatermark`; tes pgTAP untuk wrapper RPC.

## 6. Threat Model Ringkas (STRIDE)

| Ancaman | Contoh | Mitigasi |
|---|---|---|
| Spoofing | Tebak `invite_token`/PIN crew | Token 128-bit, hash untuk crew, lockout, rate limit |
| Tampering | Webhook pembayaran palsu; ubah `plan`/`limits` dari klien | Signature + idempoten; `weddings_guard` memblokir klien |
| Repudiation | Admin/crew mengubah data tanpa jejak | `audit_logs` append-only |
| Info disclosure | Tenant lain, token di log, PII ke Sentry/LLM | RLS + FK komposit; scrub log; opt-out telemetri; AI memakai sesi RLS user |
| DoS | Flood RSVP/album, rate limit auth bersama, Hari-H NAT venue | Limit per kunci yang tepat, Turnstile, cache `/u/[slug]` |
| Elevation | `private.*` terekspos, SQL test di prod | Wrapper `public`, larangan `test:db` di prod |

## 7. UU PDP: Privasi, Ekspor, Hapus

- **Wajib sebelum beta publik:** halaman `/privasi` dan `/syarat` (belum ada). Isi: pengendali data, tujuan, sub-prosesor (hosting, Cloudflare/R2 bila dipakai, Resend, Sentry, Claude pada Phase 2–3, Midtrans/Xendit pada Phase 3), retensi, hak pemilik data, prosedur hapus.
- **Minimisasi:** `guests.phone` opsional; impor CSV/Excel diparse di browser dan file mentah tidak diunggah (D-017); `ceremony_type` tidak pernah ditampilkan ke tamu.
- **Persetujuan eksplisit:** upload foto album tamu butuh checkbox tidak tercentang bawaan, disimpan `consent_given` + `consent_at`, ditolak server bila false.
- **Ekspor:** owner mengunduh bundel JSON/CSV semua data wedding tanpa hash/secret internal.
- **Hapus permanen:** server **lebih dulu** menghapus seluruh objek Storage (`wedding-files`, `invitation-media`, album) lewat Storage API, baru `DELETE FROM public.weddings`, lalu tulis `audit_logs` (`wedding_id = null`). Daftar bucket disimpan di satu konstanta pusat `WEDDING_STORAGE_BUCKETS`.
- **Objek yatim:** upload yang terputus meninggalkan objek tanpa baris `attachments`. GC terjadwal membandingkan `storage.objects` dengan metadata.
- **Keputusan untuk user:** nama pengendali data dan kontak DPO/privasi, masa retensi setelah arsip, kebijakan penghapusan akun.

## 8. Review Focus

1. Wrapper RPC `public` salah grant → pgTAP memastikan `authenticated` ditolak.
2. `private.storage_object_access` menolak modul Phase 2–3 → tes per modul baru.
3. `invitation.watermark` terbalik → tes `hasWatermark()` untuk key hilang.
4. Hapus wedding meninggalkan objek yatim → tes integrasi hapus + GC.
5. Redirect salah di belakang proxy → tes `auth/callback` dengan header forwarded.
