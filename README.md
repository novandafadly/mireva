# Platform persiapan pernikahan

Nama produk belum final dan hanya ditulis di `src/config/brand.ts`.

- Kebutuhan: [docs/BRIEF.md](docs/BRIEF.md)
- Spesifikasi: [docs/SPEC.md](docs/SPEC.md)
- Keputusan arsitektur: [docs/DECISIONS.md](docs/DECISIONS.md)
- Supabase self-hosted: [infra/supabase/README.md](infra/supabase/README.md)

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

Repo ini memakai token bawaan GitHub Actions, tanpa secret. Penyiapan di pengaturan repo, sekali saja:

1. Jadikan `main` branch default. Workflow `Auto PR` hanya terpicu bila ada di branch default.
2. **Settings → Actions → General → Workflow permissions**: aktifkan _Allow GitHub Actions to create and approve pull requests_.

CI pada PR buatan token bawaan menunggu _Approve workflows to run_. CI dari push tetap berjalan sendiri.

Disarankan: **Rules → Rulesets** untuk `main` yang mewajibkan pull request serta status check `check` dan `database`, supaya tidak ada push langsung ke `main`.

### Opsional: memakai token sendiri

Dengan secret `AUTO_PR_TOKEN`, CI pada PR berjalan tanpa persetujuan tambahan. Pasang ruleset di atas lebih dulu, tanpa daftar bypass. Buat environment `automation`, batasi _Deployment branches and tags_ ke `main`, lalu simpan token sebagai _environment secret_, bukan _repository secret_. Pakai fine-grained token dengan `Contents: read` dan `Pull requests: write`, sebatas repo yang membutuhkannya.

Pada paket GitHub Free, environment dan pembatasan branch-nya hanya tersedia untuk repo publik. Bila repo ini dijadikan privat, jangan memindahkan token ke _repository secret_: workflow di branch mana pun bisa membacanya.
