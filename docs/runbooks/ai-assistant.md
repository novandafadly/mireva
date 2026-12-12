# Asisten AI kontekstual

Modul M-22 (issue #34), halaman `/app/w/<id>/asisten`.

## Prinsip

- Semua pembacaan data lewat sesi RLS pengguna. Rute `POST /api/ai/assistant` tidak mengimpor klien `service_role`; sebuah tes menjaganya. Data anggaran dan tamu hanya dimuat bila pengguna punya izinnya, dan nama tamu tidak pernah dikirim ke model.
- Asisten hanya mengusulkan. Usulan disimpan di `ai_actions` berstatus `pending` dengan diff sebelum/sesudah. Data baru berubah setelah pengguna menyetujui lewat `rpc_decide_ai_action`, yang berjalan di bawah sesi pengguna, mensyaratkan izin edit Checklist, dan menolak usulan yang sudah lewat 24 jam (status `expired`).
- Satu jenis tindakan saat ini: menambah tugas checklist (`source = 'ai'`, `needs_review = true`). Jenis lain perlu ditambahkan di constraint `ai_actions.kind`, fungsi database, dan skema usulan di `src/lib/ai/assistant.ts`.
- Pemetaan izin (DG-15): modul asisten memakai izin `planning`.

## Kuota dan batas

- Token dicatat di `ai_usage` (fitur `assistant`) dan ditegakkan trigger `ai_usage_check_quota` terhadap `ai.monthly_tokens` (reset bulan kalender WIB). Satu pertanyaan dibatasi 6.000 token dan 1.000 karakter.
- Rate limit 10 pertanyaan per menit per pengguna.

## Konfigurasi

- `ANTHROPIC_API_KEY` mengaktifkan model Claude (`claude-haiku-5-5`). Tanpa kunci, provider palsu yang deterministik dipakai (cukup untuk lokal dan e2e), jadi produksi harus mengisinya sebelum paket berbayar menjual AI.
- Prompt dan jawaban tidak dicatat ke log atau Sentry; error provider dikembalikan sebagai kode generik.
