# Kualitas, CI/CD & Go-Live

**Status:** Draf Rencana untuk Diskusi & Persetujuan User — 2026-11-30  
**Referensi Utama:** [PLAN.md](../PLAN.md) · [BRIEF.md](../BRIEF.md) · [SPEC.md](../SPEC.md) · [DECISIONS.md](../DECISIONS.md)  
**Target Pembaca:** Founder/Owner & Agentic/Human Engineering Workers (`writing-plans` + `/tdd` + `/implement-spec`)

> **Catatan Eksekusi:** Dokumen ini adalah rencana pengembangan. **Jangan** memodifikasi kode aplikasi sebelum Decision Gate terkait disetujui user. Saat eksekusi dimulai, ikuti alur TDD task-by-task dengan checkbox (`- [ ]`).

## Daftar Isi
1. Strategi pengujian & TDD
2. Pipeline CI
3. Pipeline CD & migrasi
4. Strategi seed
5. Runbook
6. Gate Go-Live bertahap
7. Metodologi eksekusi agentik
8. Review Focus

---

## 1. Strategi Pengujian & TDD

| Lapisan | Alat | Isi | Kapan jalan |
|---|---|---|---|
| Unit | Vitest (`pnpm test`) | `money`, `dates`, `tokens`, `entitlements`, normalisasi, skema Zod | Setiap push |
| Integrasi Route Handler | Vitest + Supabase lokal | Rate limit, token, `no-store`, kontrak respons | Setiap push |
| RLS/DB | pgTAP (`pnpm test:db`) | Satu berkas per tabel, matriks peran (D-024); `anon` selalu ditolak (D-026) | Setiap push, **hanya** DB lokal/CI |
| E2E | Playwright | 3 alur smoke Phase 1 (onboarding, RSVP tamu, check-in crew); tambah alur per fase | PR ke `main` |
| Performa | Lighthouse CI | `/u/[slug]` mobile ≥ 85 | PR ke `main` |
| Aksesibilitas | `axe-core` + cek keyboard/kontras/target 44px | Halaman utama dan publik | PR ke `main` |
| Cakupan | `@vitest/coverage-v8` | Ambang minimum pada `src/lib` dan `src/features/*/actions` | Setiap push |
| Paritas | Tes khusus | Entitlement TS↔SQL; `database.types.ts` tanpa drift; `config.toml` vs prod | Setiap push |

**Aturan TDD:** merah → hijau → refaktor. Tes dituliskan dari kriteria penerimaan modul (dok 03–06), bukan dari implementasi. Bug yang ditemukan menghasilkan tes regresi terlebih dahulu. Tes pgTAP untuk migrasi baru wajib ada sebelum migrasi digabung.

**Larangan:** `test:db` ke prod; kunci/secret asli di tes; data pribadi nyata di seed/fixture.

## 2. Pipeline CI (evolusi `ci.yml`)

Kondisi sekarang: job `check` (format, lint, typecheck, test, build) dan `database` (`supabase db start` + `pnpm test:db`), tanpa blok `permissions:`.

**Tugas:**
- [ ] Tambah `permissions: contents: read` pada level workflow (SEC-08); izin tambahan per job bila perlu.
- [ ] Sematkan versi action (hash/tag tetap) dan atur dependabot/renovate.
- [ ] Tambah `supabase db advisors` dan cek drift `database.types.ts`.
- [ ] Tambah `pnpm audit` (batas severity) dan pemindaian secret.
- [ ] Tambah job Playwright, Lighthouse CI, `axe-core`, cakupan.
- [ ] Cache pnpm dan matriks yang tidak boros menit.
- [ ] Guard: job menolak bila `SUPABASE_URL` menunjuk host non-lokal saat menjalankan `test:db`.
- [ ] Branch protection di `main`: wajib CI hijau dan satu review (atau kebijakan solo yang disepakati).

**Penerimaan:** PR dengan migrasi tanpa pgTAP, types drift, atau token terbuka gagal CI.

## 3. Pipeline CD & Migrasi

**Keputusan untuk user (DG-01):** bentuk CD tergantung topologi.
- **Opsi A (VPS):** build image Docker di CI → push registry → deploy blue-green di VPS lewat SSH dengan kunci khusus deploy; Nginx berpindah upstream setelah health check `ready` lulus; rollback = pindah upstream kembali (< 10 detik).
- **Opsi B (Vercel):** deploy otomatis dari `main` setelah CI, gate `production` dengan persetujuan manual.

**Migrasi database (expand-and-contract):**
1. *Expand:* tambah kolom/tabel baru kompatibel mundur; deploy.
2. Salin/backfill; aplikasi membaca versi baru.
3. *Contract:* hapus yang lama pada rilis berikutnya.
Setiap migrasi: lulus pgTAP lokal → diterapkan ke **staging** otomatis → prod dengan persetujuan manual, dan **sebelum prod ada backup segar**. Tidak ada migrasi saat jendela Hari-H (freeze).

**Rahasia:** disimpan di secret manager platform CI/server, tidak di repo; rotasi terjadwal; kunci deploy hanya bisa menjalankan skrip deploy.

## 4. Strategi Seed

`supabase/seed.sql` (saat ini kosong) dibuat modular dan **sintetis**:
1. Plans (jika tidak di migrasi), akun uji, satu wedding lengkap.
2. Tambahan per modul: vendor, tamu 500 baris, sesi, undangan terbit, RSVP, check-in.
3. Dataset beban untuk uji Hari-H dan impor (generator, bukan data nyata).
Seed tidak boleh dijalankan di prod. Staging memakai seed yang sama agar demo dan drill konsisten.

## 5. Runbook (indeks; ditulis saat fase terkait)

| Runbook | Isi | Pemilik tugas |
|---|---|---|
| Deploy dan rollback | Langkah blue-green/Vercel, kriteria batal | Dok 07 §3 |
| Pemulihan backup | Restore ke staging, verifikasi | Dok 01 §6 |
| Rotasi kunci | JWT/ANON, `CRON_SECRET`, SMTP, kunci backup | Dok 01 |
| Insiden: DB penuh/mati | Diagnosa disk, koneksi, failover | Dok 01 |
| Insiden Hari-H | Eskalasi, mode gladi crew, ekspor tamu offline | Dok 03 modul 1.8 |
| Kebocoran data | Isolasi, penilaian, pemberitahuan sesuai UU PDP | Dok 02 §7 |
| Permintaan hapus/ekspor user | Prosedur dan SLA | Dok 02 §7 |

## 6. Gate Go-Live Bertahap

Gate dinilai dengan checklist; **tidak lolos = tidak lanjut**.

**G0 — Foundation Lock (sebelum modul 1.5):**
- [ ] DG-01, DG-02, DG-03 diputuskan; PR usang ditutup
- [ ] Audit live selesai; staging ada; backup off-site berjalan dan satu restore drill sukses
- [ ] `ci.yml` memiliki `permissions`, drift types, advisors

**G1 — MVP Beta (undangan teman/keluarga, gratis):**
- [ ] Modul 1.5–1.9 selesai; 3 alur Playwright hijau; Lighthouse ≥ 85; axe tanpa isu serius
- [ ] SEC-01/02/04/05/06/08 selesai; `DISABLE_SIGNUP=false` hanya setelah SMTP + SPF/DKIM/DMARC (DG-06)
- [ ] `/privasi`, `/syarat`, ekspor dan hapus data berfungsi
- [ ] Monitoring + alert aktif; protokol Hari-H diuji pada gladi
- [ ] Gladi penuh: satu wedding uji dari onboarding sampai check-in

**G2 — Phase 2:**
- [ ] Cron dan dead-man's switch berjalan; reviewer adat menandatangani konten yang tampil
- [ ] AI: kuota, konfirmasi wajib, opt-out Sentry terverifikasi

**G3 — Komersial (Phase 3):**
- [ ] Gateway sandbox lulus; webhook idempoten; kebijakan refund/pajak
- [ ] R2 untuk album, kuota storage, UU PDP persetujuan album
- [ ] Review D-031 (DG-18) dan keputusan tetap/pindah hosting

**G4 — Skala WO (Phase 4):**
- [ ] Suite pgTAP lama hijau setelah refactor RLS; audit admin
- [ ] Rencana migrasi Supabase Pro sudah dilatih di staging

**Beta bertahap:** 1 wedding nyata bersama pengawasan → 5 → 20, dengan jendela evaluasi per tahap (error, latensi, insiden, umpan balik).

## 7. Metodologi Eksekusi Agentik

- Per modul: `writing-plans` → pecah jadi tugas kecil → `tdd` per tugas → `subagent-driven-development` atau `executing-plans` → `verification-before-completion` (jalankan perintah, bukan klaim) → PR kecil.
- Satu migrasi per PR bila memungkinkan; PR yang menyentuh RLS wajib menyertakan pgTAP.
- Agen tidak boleh menjalankan perintah ke prod dan tidak boleh menyalin secret ke repo.
- Setelah tiap modul: retro singkat dan perbarui `docs/DECISIONS.md` untuk ADR yang disetujui (D-032+), **atas persetujuan user**.

## 8. Review Focus

1. CI hijau tetapi tidak menangkap kebocoran RLS → matriks peran wajib per tabel.
2. `test:db` bocor ke prod → guard otomatis di CI dan skrip.
3. Migrasi merusak prod → staging wajib dan backup sebelum migrasi.
4. Lighthouse/axe flaky → ambang dan percobaan ulang terbatas, bukan dimatikan.
5. Gate dilewati karena tekanan jadwal → gate adalah syarat, bukan saran.
