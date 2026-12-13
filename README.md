# Platform persiapan pernikahan

Nama produk belum final dan hanya ditulis di `src/config/brand.ts`.

- Kebutuhan: [docs/BRIEF.md](docs/BRIEF.md)
- Spesifikasi: [docs/SPEC.md](docs/SPEC.md)
- Rencana pengembangan: [docs/PLAN.md](docs/PLAN.md)
- Keputusan arsitektur: [docs/DECISIONS.md](docs/DECISIONS.md)
- Status & serah terima proyek: [docs/STATUS.md](docs/STATUS.md)
- Discovery produk:
  - Pernyataan masalah: [docs/product/problem.md](docs/product/problem.md)
  - Peta perjalanan pengguna: [docs/product/journeys.md](docs/product/journeys.md)
  - Kriteria sukses & pengukuran: [docs/product/success-criteria.md](docs/product/success-criteria.md)
  - Analisis kesenjangan: [docs/product/gaps.md](docs/product/gaps.md)
  - Rencana validasi & uji template: [docs/product/research-plan.md](docs/product/research-plan.md)
  - Telaah kritis (Desember 2026): [docs/product/review-2026-12.md](docs/product/review-2026-12.md)
  - Keputusan wedge perencanaan (D-036): [docs/product/wedge-perencanaan.md](docs/product/wedge-perencanaan.md)
- Supabase self-hosted: [infra/supabase/README.md](infra/supabase/README.md)
- Deploy aplikasi ke server sendiri: [infra/app/README.md](infra/app/README.md)

## Menjalankan

Butuh Node 22, pnpm, dan Docker (untuk Supabase lokal).

```bash
pnpm install
pnpm db:start          # Supabase lokal; salin URL dan kunci ke .env.local
cp .env.example .env.local
pnpm dev
```

## Pemeriksaan

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test              # Vitest
pnpm test:db           # pgTAP, butuh Supabase lokal
pnpm build
```

## Alur PR

Push ke branch `claude/**` menjalankan CI. Bila lulus, workflow `Auto PR` membuka PR ke branch default. Merge tetap dilakukan manusia.

Penyiapan di pengaturan repo, sekali saja:

1. Jadikan `main` branch default. Workflow `Auto PR` hanya terpicu bila ada di branch default.
2. **Rules → Rulesets**, untuk `main`: wajibkan pull request serta status check `check` dan `database`, tanpa daftar bypass. Tanpa ini, siapa pun yang bisa push ke `main` bisa mengubah workflow dan membaca token.
3. **Environments → `automation`**: pada _Deployment branches and tags_ pilih _Selected branches_, isi `main` saja. Simpan token sebagai _environment secret_ `AUTO_PR_TOKEN`, bukan _repository secret_. Pakai fine-grained token dengan `Contents: read` dan `Pull requests: write`, sebatas repo yang membutuhkannya.
4. Opsional: **General → Allow auto-merge**, lalu klik _Enable auto-merge_ pada PR.

Tanpa `AUTO_PR_TOKEN`, workflow memakai token bawaan. Untuk itu aktifkan **Actions → General → Allow GitHub Actions to create and approve pull requests**, dan klik _Approve workflows to run_ di tiap PR.

Pada paket GitHub Free, environment dan pembatasan branch-nya hanya tersedia untuk repo publik. Bila repo ini dijadikan privat, jangan memindahkan token ke _repository secret_: workflow di branch mana pun bisa membacanya.
