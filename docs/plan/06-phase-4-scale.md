# Phase 4 — Skala (WO SaaS, Referral, Admin, Layar Sambutan, Offline Penuh)

**Status:** Draf Rencana untuk Diskusi & Persetujuan User — 2026-11-30  
**Referensi Utama:** [PLAN.md](../PLAN.md) · [BRIEF.md](../BRIEF.md) · [SPEC.md](../SPEC.md) · [DECISIONS.md](../DECISIONS.md)  
**Target Pembaca:** Founder/Owner & Agentic/Human Engineering Workers (`writing-plans` + `/tdd` + `/implement-spec`)

> **Catatan Eksekusi:** Dokumen ini adalah rencana pengembangan. **Jangan** memodifikasi kode aplikasi sebelum Decision Gate terkait disetujui user. Saat eksekusi dimulai, ikuti alur TDD task-by-task dengan checkbox (`- [ ]`).

## Daftar Isi
1. Global Constraints
2. 4.1 Wedding Organizer multi-klien (M-24)
3. 4.2 Referral (M-25)
4. 4.3 Admin back-office (M-26)
5. 4.4 Layar sambutan & offline penuh (M-27)
6. Infrastruktur skala
7. Urutan & Dependensi
8. Review Focus

---

## 1. Global Constraints

- Prasyarat: Phase 3 live dan stabil, billing berjalan, ada pelanggan berbayar.
- **Jangan memulai 4.1 sebelum ada permintaan nyata dari WO** (hindari membangun fitur tanpa pasar).
- Perubahan RLS bersifat berisiko tinggi karena menyentuh semua tabel. Aturan SQL/RLS dan wrapper RPC di [02](./02-architecture-and-security.md).
- Seluruh aksi admin ditulis ke `audit_logs`.

---

## 2. Phase 4.1 — Wedding Organizer Multi-Klien (F-24, M-24 `organizations_wo_saas.sql`)

**Skema:** `organizations`, `organization_members`, `weddings.organization_id` (nullable).
**Refactor RLS:** `private.is_member`, `is_owner`, `has_access`, `can_manage` diperluas agar anggota organisasi mendapat akses sesuai peran, **tanpa mengubah perilaku** untuk wedding tanpa organisasi.
- [ ] **Sebelum refactor:** bekukan seluruh 14+ berkas pgTAP sebagai suite regresi; semua harus tetap hijau tanpa perubahan assertion.
- [ ] Tambah pgTAP baru: anggota org A tidak melihat wedding org B; anggota org tanpa keanggotaan wedding sesuai peran; pasangan pemilik tetap bisa mengakses wedding mereka.
- [ ] Benchmark: query RLS pada tabel terbesar (`guests`, `checkins`) tidak melambat berarti (bandingkan `EXPLAIN` sebelum/sesudah).
- [ ] Dasbor multi-klien WO; branding undangan opsional; tagihan bulanan berulang.
- **Keputusan untuk user (DG-17):** serah-terima wedding WO↔pasangan, masa tenggang saat langganan WO berakhir (akses baca-saja? ekspor?), siapa pemilik data (UU PDP: WO sebagai pemroses atas nama pasangan; perbarui `/privasi`).

**Penerimaan:** nol regresi pgTAP; langganan WO berakhir → mode baca-saja dan ekspor tetap tersedia sesuai kebijakan.

## 3. Phase 4.2 — Referral (F-25, M-25 `referrals.sql`)

`referral_codes`, `referral_credits` (buku besar kredit append-only), penebusan saat checkout.
- Anti-penyalahgunaan: tanpa self-referral, satu penebusan per akun baru, kedaluwarsa, batas kredit.
- [ ] pgTAP: self-referral ditolak, penebusan ganda ditolak, saldo = jumlah buku besar.
- [ ] Vitest: kredit diterapkan idempoten pada webhook pembayaran (menggunakan jalur 3.6).

## 4. Phase 4.3 — Admin Back-Office (F-26, M-26 `admin_template_registry.sql`)

`/admin/*` ditambahkan ke matcher `src/proxy.ts` dan dijaga `private.is_platform_admin()` **di server** (bukan hanya proxy). Isi: registri template undangan, alur review/publish konten adat (menggantikan alur manual 2.2), CRUD `plans` dan harga, pencarian user, penampil `orders`/`payment_events`, penampil `audit_logs`.
- [ ] Tes: non-admin mendapat 404/redirect di setiap rute dan Server Action admin.
- [ ] Tes: setiap penulisan admin menghasilkan baris `audit_logs`.
- [ ] Admin memakai 2FA (aktifkan MFA GoTrue) dan daftar admin hanya lewat `service_role`/SQL, tidak lewat UI publik.
- [ ] Impersonasi user, bila ada, hanya baca-saja, berbatas waktu, dan tercatat.

## 5. Phase 4.4 — Layar Sambutan & Offline Penuh (F-27, M-27 `greeting_screens.sql`)

**Layar sambutan:** `greeting_screens` (`token_hash`, dapat dicabut dan kedaluwarsa), `/layar/[token]` menampilkan umpan check-in. Umpan hanya memuat **nama dan waktu check-in**, tidak pernah telepon, catatan VIP, `invite_token`, atau `qr_token`.
**Offline penuh:** upgrade PWA Turbopack-native Serwist: precache seluruh app, Background Sync, UI resolusi konflik untuk check-in dan edit.
- [ ] Tes proyeksi umpan: field terlarang tidak pernah muncul (tes snapshot terhadap tipe respons).
- [ ] Tes koneksi: banyak koneksi layar tidak menghabiskan pool; gunakan polling/Realtime dengan batas.
- [ ] Playwright offline: matikan jaringan, lakukan check-in dan edit, nyalakan, sinkron dengan konflik terselesaikan.
- [ ] Rancang UX konflik bersama pengguna nyata; jangan menebak.

## 6. Infrastruktur Skala (rujukan [01](./01-infrastructure-and-ops.md) bagian 7)

| Pemicu | Tindakan |
|---|---|
| ≥ 30–50 wedding berbayar/bulan, DB > 10 GB, atau butuh SLA Hari-H | Migrasi ke Supabase Pro (DG-18); kode cukup ganti URL + kunci + data |
| Satu instans Next.js jenuh | Beberapa replika, `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` tetap, Redis untuk `cacheHandlers` |
| Beban baca tinggi | Read replica, pooler (Supavisor) |
| Rate limit Postgres jadi hotspot | Pindah ke Redis/Valkey di balik `rateLimit()` tanpa ubah pemanggil |

**Rencana migrasi ke Supabase Pro:** latihan di staging, jendela pemeliharaan, `pg_dump`/restore, ganti DNS API, verifikasi RLS dan Storage, simpan instance lama baca-saja selama masa tenggang, uji rollback.

## 7. Urutan & Dependensi

```mermaid
flowchart LR
  B[Billing 3.6] --> R[4.2 Referral]
  B --> W[4.1 WO SaaS]
  W --> A[4.3 Admin]
  R --> A
  P[Phase 1.8 check-in] --> L[4.4 Layar & offline]
```

4.3 sebaiknya sebagian dibangun lebih awal (penampil `audit_logs`, `orders`) bila operasional sudah memerlukannya, tanpa menunggu 4.1.

## 8. Review Focus

1. Refactor RLS memutus akses yang ada → suite pgTAP lama harus lulus tanpa perubahan.
2. Kebocoran lintas organisasi → tes dua organisasi.
3. Layar sambutan membocorkan PII → tes proyeksi.
4. Penyalahgunaan referral → tes batas dan idempoten.
5. Aksi admin tanpa audit atau tanpa pemeriksaan di server → tes per Server Action.
