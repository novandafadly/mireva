# Mireva — Rencana Pengembangan End-to-End (Indeks Utama)

**Status:** Disetujui User — Eksekusi Aktif (Gate G0 & Phase 1) — 2026-12-01  
**Referensi Utama:** [PLAN.md](./PLAN.md) · [BRIEF.md](./BRIEF.md) · [SPEC.md](./SPEC.md) · [DECISIONS.md](./DECISIONS.md) · [AGENTS.md](../AGENTS.md)  
**Tracker Tiket Aktif:** GitHub Issues (`novandafadly/mireva`, konfigurasi di [docs/agents/](./agents/))  
**Target Pembaca:** Founder/Owner & Agentic/Human Engineering Workers (`AGENTS.md` + GitHub Issues + TDD)

> **Catatan Eksekusi:** Rencana ini telah disetujui untuk dieksekusi bertahap **satu fase pada satu waktu** (mulai Gate G0 → Phase 1). Setiap tiket wajib mengikuti alur TDD + verifikasi penuh + commit kecil yang sering agar kontinuitas terjaga di platform AI mana pun.

## Daftar Isi
1. Ringkasan eksekutif
2. Kondisi saat ini
3. Peta volume
4. Roadmap & dependensi
5. Register Decision Gate
6. ADR Tercatat (`DECISIONS.md`)
7. Langkah berikutnya

---

## 1. Ringkasan Eksekutif

Mireva adalah aplikasi perencanaan dan undangan pernikahan untuk pasar Indonesia (Next.js 16.4.6, Supabase, RLS ketat). Phase 1 modul 1.0–1.4 sudah ada (auth, wedding + anggota, perencanaan, anggaran, pembayaran, lampiran). Sisa pekerjaan: Gate G0 (hardening infra, staging, backup), modul 1.5–1.9 (MVP), Phase 2 (pembeda), Phase 3 (platform lengkap + monetisasi), Phase 4 (skala WO).

Prinsip rencana ini: **keamanan dan backup dulu** (karena satu server tanpa cadangan adalah risiko terbesar), **keputusan user terkunci di depan** (Decision Gate P0), **TDD** di setiap tugas, dan **dokumentasi + commit sering** agar lintas platform AI selalu sinkron.

## 2. Kondisi Saat Ini

| Area | Status |
|---|---|
| Kode | Phase 1 sampai 3 sudah ter-merge ke `main`; status terkini dan langkah berikut ada di [STATUS.md](./STATUS.md) |
| PR GitHub | PR #10 merged; PR lama (#9, #8, #5, #2) sudah ditutup |
| Brand | `src/config/brand.ts` sudah `"Mireva"` |
| Infra (kata user) | Ada: domain, VPS OCI Free Tier, nginx + SSL, Supabase self-hosted di OCI. Belum ada: staging, backup off-site, observability |
| Infra (terverifikasi repo) | `infra/supabase/` dan `infra/app/` sudah ada, namun masih perlu hardening (lihat [Vol. 01](./plan/01-infrastructure-and-ops.md)); kondisi live belum diaudit |
| Tracker & Agent | GitHub Issues aktif dengan label triage & fase; panduan lintas platform di `AGENTS.md` & `docs/agents/` |
| Belum ada | Lihat [STATUS.md](./STATUS.md) bagian 3 (menunggu pemilik); `/privasi` dan `/syarat` sudah ada tetapi teks legal final menunggu pemilik |

## 3. Peta Volume

| Vol. | Berkas | Isi |
|---|---|---|
| 01 | [Infrastruktur & Operasi](./plan/01-infrastructure-and-ops.md) | Audit live, hardening, opsi hosting, environment, observability, backup/DR, jalur skala |
| 02 | [Arsitektur & Keamanan](./plan/02-architecture-and-security.md) | Panduan Next.js 16.4.6, seam, kontrak RLS, rate limit, STRIDE, UU PDP |
| 03 | [Phase 1 MVP](./plan/03-phase-1-mvp-completion.md) | Gate pre-1.5, stabilisasi, modul 1.5–1.9 |
| 04 | [Phase 2](./plan/04-phase-2-differentiators.md) | Wishlist, adat, keuangan lanjutan, AI struk, pengingat |
| 05 | [Phase 3](./plan/05-phase-3-complete-platform.md) | Moodboard, seserahan, editor blok, asisten AI, pasca-acara, billing |
| 06 | [Phase 4](./plan/06-phase-4-scale.md) | WO SaaS, referral, admin, layar sambutan, offline penuh |
| 07 | [Kualitas, CI/CD & Go-Live](./plan/07-quality-cicd-and-golive.md) | Strategi tes, CI/CD, seed, runbook, gate G0–G4 |

## 4. Roadmap & Dependensi

```mermaid
flowchart TD
  G0["G0 Foundation Lock: keputusan P0, audit, hardening, staging, backup"] --> S["Stabilisasi 1.0-1.4"]
  S --> M15["1.5 Vendor"]
  M15 --> M16["1.6 Tamu & sesi"]
  M16 --> M17["1.7 Undangan & RSVP"]
  M17 --> M18["1.8 Check-in & Crew"]
  M18 --> M19["1.9 Hardening"]
  M19 --> G1["G1 MVP Beta"]
  G1 --> P2["Phase 2"]
  P2 --> G2["G2"]
  G2 --> P3["Phase 3 + billing"]
  P3 --> G3["G3 Komersial"]
  G3 --> P4["Phase 4"]
  P4 --> G4["G4 Skala WO"]
```

Perkiraan urutan (tanpa tanggal; durasi dihitung setelah kapasitas tim diketahui): infrastruktur P0 dan stabilisasi dapat berjalan paralel dengan 1.5. Modul 1.7 membawa rate limit yang ditarik maju. Modul 1.8 butuh Realtime aktif. Reviewer adat (Phase 2) dan KYC payment gateway Midtrans (Phase 3) memiliki lead time non-engineering, jadi mulai lebih awal.

## 5. Register Decision Gate

Status per 2026-12-01 — seluruh Decision Gate P0–P2 telah dikunci.

| ID | Prioritas | Keputusan | Keputusan Terpilih | Status | Volume |
|---|---|---|---|---|---|
| DG-01 | P0 | Topologi hosting aplikasi + hasil audit live | **Opsi A (VPS OCI Free Tier — verifikasi Ampere A1 Flex)** | Terkunci (User) | 01 |
| DG-02 | P0 | Pilih desain UI (#9 "Pasar Bunga" vs #10 "Kertas & Daun"), tutup PR usang (#2, #5, #8) | **PR #10 ("Kertas & Daun" + setup VPS)** merged; PR #9, #2, #5, #8 ditutup | Selesai | 03 |
| DG-03 | P0 | Brand, tagline, domain app dan API | **Mireva** (`src/config/brand.ts`); domain tetap privat di env | Terkunci (User) | 03 |
| DG-04 | P0 | Cloudflare + R2 untuk media dan backup | **Adopsi Cloudflare Free + R2** | Terkunci (Default) | 01 |
| DG-05 | P0 | WireGuard vs Tailscale; strategi rate limit auth | **WireGuard** (bila 2 VM; loopback jika 1 VM) + **browser auth + Turnstile** | Terkunci (Default) | 01, 02 |
| DG-06 | P0 | Email: Resend untuk app dan SMTP GoTrue, SPF/DKIM/DMARC | **Resend terpadu** + SPF/DKIM/DMARC | Terkunci (Default) | 01 |
| DG-07 | P0 | Payment gateway, harga/kuota, nasib paket beta | **Midtrans** (terima usaha perorangan KTP + NPWP); beta *grandfathered*; baseline paket paid one-time + kuota R2 | Terkunci (User/Rekomendasi) | 05 |
| DG-08 | P1 | Kuota tamu per pihak (`side='both'`, row vs pax) | Hitung total `pax_quota`; `both` dihitung terpisah | Terkunci (Default) | 03 |
| DG-09 | P1 | Status multi-sesi dan reserved slug | Status turunan per sesi plus ringkasan; blocklist slug | Terkunci (Default) | 03 |
| DG-10 | P1 | Musik latar: trek bawaan vs unggah | Trek royalty-free bawaan (tanpa autoplay) | Terkunci (Default) | 03 |
| DG-11 | P1 | Transport sesi crew dan fallback `expires_at` | Token di IndexedDB; fallback tanggal wedding + 1 hari | Terkunci (Default) | 03 |
| DG-12 | P1 | `/app` satu wedding: redirect atau daftar | Redirect otomatis (sesuai SPEC) | Terkunci (Default) | 03 |
| DG-13 | P2 | Reviewer manusia konten adat | Cari reviewer sejak awal Phase 2; konten tetap `draft` sebelum direviu | Terkunci (Default) | 04 |
| DG-14 | P2 | Notifikasi penugasan; reset kuota AI; scrub PII | Harian; kalender WIB; scrub PII aktif | Terkunci (Default) | 04 |
| DG-15 | P2 | Pemetaan izin modul Phase 3 | Petakan ke 10 key izin yang ada bila memungkinkan | Terkunci (Default) | 05 |
| DG-16 | P2 | Generator PDF/Excel tanpa Chromium | `@react-pdf/renderer`/`pdf-lib` + `exceljs` | Terkunci (Default) | 04 |
| DG-17 | P2 | Kebijakan multi-org WO dan referral | Putuskan detail bersama WO pertama; default mode baca-saja + ekspor saat langganan berakhir | Terkunci (Default) | 06 |
| DG-18 | P2 | Pemicu migrasi ke Supabase Pro | ≥ 30–50 wedding berbayar/bulan, DB > 10 GB, atau SLA Hari-H | Terkunci (Default) | 01, 06 |

**Default operasional (non-DG) yang dikunci sementara (dapat diubah kapan saja):**
- **Target RPO / RTO:** MVP Beta `24 jam / 4 jam`; Phase 2–3 `≤ 15 menit (WAL) / 2 jam`; Phase 4 `≤ 5 menit / 1 jam`.
- **On-call Hari-H:** Solo founder (notifikasi Telegram + protokol H-1 freeze deploy & mode gladi).
- **Pengendali data UU PDP:** Pemilik pribadi Mireva (kontak privasi via alamat email resmi domain Mireva saat `/privasi` ditulis di stabilisasi).
- **Retensi data pasca-arsip:** Data arsip disimpan selama akun aktif; penghapusan permanen tersedia kapan saja oleh owner.

## 6. ADR Tercatat (`DECISIONS.md`)

| ADR | Isi | Terkait | Status |
|---|---|---|---|
| D-032 | Hosting aplikasi di VPS OCI (`output: "standalone"`, Docker, systemd timer cron) | DG-01 | Tercatat di `DECISIONS.md` |
| D-033 | Cloudflare Free + R2 untuk edge, WAF/Turnstile, media, dan backup off-site | DG-04 | Tercatat di `DECISIONS.md` |
| D-034 | Jaringan privat VPS↔OCI (WireGuard/loopback) dan perbaikan rate limit auth via browser + Turnstile | DG-05 | Tercatat di `DECISIONS.md` |
| D-035 | Midtrans untuk payment gateway usaha pribadi dan Resend terpadu untuk email | DG-06, DG-07 | Tercatat di `DECISIONS.md` |
| D-036 | Wedge produk: perencanaan pernikahan, undangan sebagai fitur pendukung | Keputusan pemilik 13 Des 2026 | Tercatat di `DECISIONS.md` |

## 7. Langkah Berikutnya

1. Kerjakan tiket **Gate G0** dan **Phase 1** dari GitHub Issues (`gh issue list --state open --label ready-for-agent`) mengikuti urutan blocking edges.
2. User menjalankan tiket audit live OCI (`ready-for-human`) pada VPS OCI Free Tier dan mencatat hasilnya di catatan privat (bukan repo publik).
3. Agen mengerjakan tiket `ready-for-agent` satu per satu dengan TDD + verifikasi + commit kecil, menutup tiket dengan ringkasan verifikasi di komentar issue.
4. Setelah Phase 1 lulus Gate G1 (MVP Beta), buat tiket Phase 2 di GitHub Issues setelah persetujuan user.
