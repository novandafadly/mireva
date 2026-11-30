# Journey Map (Proto): Owner baru menyiapkan wedding, 2 minggu pertama

Status: **proto-map, keadaan saat ini (current state)**. Bukan hasil riset pengguna.
Dibuat dari: `PRODUCT.md`, `DESIGN.md`, `docs/BRIEF.md`, `docs/SPEC.md` (bagian 3 dan 6), `messages/id.json`, dan kode di `src/app` dan `src/features`. Tidak ada wawancara, analitik, atau tiket dukungan.

## Cara membaca dokumen ini

- **Semua isi persona** (tujuan, pikiran, perasaan, kurva sentimen, ekspektasi) adalah **[Inferensi]**: dugaan dari dokumen produk dan perilaku UI. Jangan dikutip sebagai temuan pengguna. Label ini berlaku untuk seluruh baris itu, jadi tidak diulang per butir.
- **Titik masalah** memuat bukti dari kode: nama file di dalam kurung. Bukti itu fakta dari kode. Dampaknya ke perasaan pengguna tetap **[Inferensi]**.
- Aturan sintaks: aksi diawali kata kerja, pikiran berbentuk pertanyaan, perasaan berupa kata sifat, titik masalah diawali gerund (kata kerja berimbuhan "me-", bentuk proses berjalan), peluang diawali kata kerja perubahan.
- Cakupan: hanya modul yang sudah dibangun (auth, wedding, dasbor, checklist, rundown, anggaran, pembayaran, anggota, gabung). Vendor, tamu, undangan, hari H belum punya UI dan tidak dipetakan.
- Validasi yang dibutuhkan ada di bagian terakhir: peta ini baru berguna setelah dicocokkan dengan 5 wawancara pasangan nyata (minimum yang disarankan metodologinya).

## Persona dan skenario (asumsi)

**Persona: Owner A**, pembuat akun, salah satu dari pasangan yang baru lamaran dan menyiapkan sendiri (self-serve). Pasangannya (Owner B) belum punya akun. Asumsi dari `PRODUCT.md`: HP dan laptop sama penting; HP untuk cek cepat dan centang tugas, laptop untuk kerja panjang seperti anggaran. Usia dan kenyamanan digital tidak diketahui. Persona ini arketipe asumsi, bukan orang nyata.

**Skenario yang dipetakan.** Owner A mendaftar lewat HP, membuat wedding dengan tanggal pasti sekitar 7 bulan lagi dan total anggaran terisi, lalu dalam 14 hari mengerjakan checklist, merapikan rundown, mengisi anggaran dan jadwal pembayaran, mengundang pasangan, dan satu kali ingin mengubah rencana. Angka "7 bulan" dipilih untuk menggambarkan efek tenggat yang dipadatkan (lihat Fase 3). Jenis pengalaman: **kontinu** (berminggu-minggu) dengan awal **transaksional** (daftar sampai dasbor).

## Ringkasan 7 fase

| # | Fase | Hari | Perangkat (asumsi) | Route utama | Sentimen (-2 s.d. +2) |
|---|---|---|---|---|---|
| 1 | Masuk dan daftar | 0 | HP | `/`, `/daftar`, `/auth/callback`, `/app` | 0 lalu -1 |
| 2 | Menyusun wedding dan melihat dasbor | 0 | HP | `/app/baru`, `/app/w/[id]/dasbor` | +1, 0, +2, 0 |
| 3 | Mengerjakan checklist | 1 sampai 7 | HP | `/app/w/[id]/checklist` | +1 lalu -1 |
| 4 | Merapikan rundown | 2 sampai 10 | HP lalu laptop | `/app/w/[id]/rundown` | +1 lalu 0 |
| 5 | Mengisi anggaran dan pembayaran | 3 sampai 14 | Laptop | `/app/w/[id]/anggaran`, `/anggaran/pembayaran` | +1, -1, +1 |
| 6 | Mengundang pasangan dan panitia | 2 sampai 14 | Laptop | `/app/w/[id]/pengaturan/anggota`, `/gabung/[token]` | 0, -1, +1 |
| 7 | Menyesuaikan rencana | 8 sampai 14 | Laptop atau HP | tidak ada route (jalan buntu) | -2 |

### Kurva sentimen (teks)

Skala -2 (sangat negatif) sampai +2 (sangat positif); panah menunjukkan arah di dalam satu fase.

```
Fase 1  Daftar          0  ->  -1
Fase 2  Wizard + dasbor +1 ->   0 -> +2 -> 0
Fase 3  Checklist       +1  ->  -1
Fase 4  Rundown         +1  ->   0
Fase 5  Anggaran        +1  ->  -1 -> +1
Fase 6  Undang          0   ->  -1 -> +1
Fase 7  Ubah rencana    -2
```

Titik tertinggi: dasbor pertama kali terisi (2c). Titik terendah: ingin mengubah tanggal atau total anggaran dan tidak menemukan caranya (fase 7). Menurut Peak-End Rule, akhir minggu kedua yang menjadi kenangan adalah titik terendah itu, jadi urutan perbaikan harus menutup fase 7 lebih dulu (lihat prioritas).

---

## Fase 1. Masuk dan daftar (hari 0)

**Tujuan.** Bisa mulai memakai tanpa urusan teknis; mendapat akun dengan cepat.

**Aksi.**
- Membuka alamat Mireva dari tautan yang dibagikan atau mengetik sendiri.
- Mengisi nama lengkap, email, sandi (minimal 8 karakter) di form daftar.
- Membuka email konfirmasi lalu mengetuk tautannya.
- Mendarat di daftar wedding dan mengetuk "Buat wedding".

**Touchpoint.** Halaman depan (`/`), form daftar (`/daftar`), tombol Google, email konfirmasi Supabase, callback (`/auth/callback`), daftar wedding (`/app`).

**Pikiran.** Apa Mireva ini dan apa untungnya buat kami? Di mana tombol daftar? Apakah email konfirmasi sudah masuk? Setelah konfirmasi, harus mulai dari mana?

**Perasaan.** Penasaran, lalu bingung (di halaman depan), lalu tertahan (menunggu email), lalu agak lega.

**Titik masalah.**
- Mencari tombol daftar di halaman depan yang hanya berisi judul, satu kalimat, dan teks "Sedang dibangun." tanpa satu pun tautan (`src/app/page.tsx`, `messages/id.json` kunci `home`).
- Menunggu tanpa tahu email mana yang dikirimi: setelah daftar, form diganti satu pesan "Cek email Anda…" tanpa menyebut alamatnya, tanpa tombol kirim ulang, tanpa jalan kembali jika salah ketik (`src/features/auth/auth-form.tsx` cabang `state.notice`, `src/features/auth/actions.ts`).
- Mendarat di layar kosong setelah konfirmasi: `/app` hanya menampilkan satu kalimat muted untuk daftar kosong, sementara tombol "Buat wedding" berada di baris judul seperti saat daftar sudah terisi; tidak ada langkah berikutnya yang menonjol. SPEC 6.1 dan bagian 3 menyebut `/app` meneruskan langsung ke wedding bila hanya satu, tetapi belum diterapkan (`src/app/app/page.tsx`).

**Peluang.**
- Tambahkan tombol "Daftar" dan "Masuk" di halaman depan.
- Tampilkan alamat email dan tombol "Kirim ulang" di pesan cek email.
- Jadikan empty state `/app` sebagai ajakan satu tombol utama, dan buka wedding langsung bila hanya ada satu.

**Kesenjangan ekspektasi.** Ekspektasi: produk "satu alur" yang sudah siap (sesuai kalimat pembuka). Kenyataan: halaman bertuliskan sedang dibangun dan tanpa pintu masuk. Reset ekspektasi tidak terjadi; kepercayaan pertama diuji sebelum produk dilihat.

---

## Fase 2. Menyusun wedding dan melihat dasbor (hari 0)

**Tujuan.** Mendapat rencana awal yang bisa langsung dipakai tanpa mengetik banyak.

**Aksi.**
- Mengisi nama mempelai pertama dan kedua.
- Memilih "Sudah pasti" lalu mengisi tanggal; mengisi kota; membiarkan zona waktu bawaan.
- Memilih jenis upacara dan maksimal dua adat.
- Mengisi perkiraan jumlah tamu dan total anggaran.
- Mengetuk "Buat wedding dan susun rencana".
- Membaca dasbor: hitung mundur, progres, anggaran, pembayaran terdekat, fokus minggu ini.

**Touchpoint.** Wizard satu halaman (`/app/baru`), dasbor (`/app/w/[id]/dasbor`).

**Pikiran.** Kenapa nama saya tidak sudah terisi? Apakah adat Jawa saya benar-benar dipakai? Apakah angka anggaran bisa diubah nanti? Apa yang sudah dibuatkan untuk saya? Harus klik apa sekarang?

**Perasaan.** Antusias, lelah (form panjang), cemas (satu kesempatan?), takjub (rencana muncul), lalu ragu (apa berikutnya).

**Titik masalah.**
- Mengisi 11 isian dalam lima bagian di satu halaman panjang di HP, tanpa pembagian langkah dan tanpa nama yang sudah diisi dari akun (`src/features/weddings/create-wedding-form.tsx`).
- Mempercayai pilihan adat yang ternyata tidak mengubah isi rencana: petunjuk "Template per adat sedang disiapkan; pilihan Anda disimpan" baru terbaca setelah kotak dicentang, di bawah daftar (`create-wedding-form.tsx`, `messages/id.json` `weddings.create.customsHint`; `src/features/onboarding/plan.ts` memakai template umum saja).
- Menerima pesan galat umum tanpa tahu isian mana yang salah: satu kalimat menyebut lima kemungkinan sekaligus (`messages/id.json` `weddings.create.errors.invalidInput`, `create-wedding-form.tsx`).
- Menunggu tanpa kabar saat rencana disusun: tombol hanya menjadi nonaktif dengan label yang sama, padahal satu transaksi menyimpan puluhan baris (`create-wedding-form.tsx` `disabled={pending}`; `src/features/weddings/actions.ts`).
- Mencari "apa berikutnya" di dasbor: bagian "Fokus minggu ini" berada paling bawah setelah kartu anggaran dan pembayaran (yang kosong di hari pertama), di HP perlu menggulir; tidak ada ringkasan "kami sudah buatkan N tugas, 2 sesi, 11 kategori" (`src/app/app/w/[weddingId]/dasbor/page.tsx`).
- Mengetuk daftar fokus yang tidak bisa diketuk: judul tugas dan pembayaran di dasbor hanya teks, tanpa tautan ke checklist atau pembayaran; satu-satunya tautan di dasbor adalah "Buka anggaran" (`dasbor/page.tsx`).
- Memahami 9 tugas yang semuanya jatuh tempo hari ini: tenggat yang sudah lewat dipaksa menjadi hari ini, dan dasbor hanya menampilkan 5 tanpa tahu sisanya (`src/features/onboarding/plan.ts` fungsi `dueDate`, `src/features/dashboard/summary.ts` `focusThisWeek` `max = 5`).

**Peluang.**
- Pecah wizard menjadi langkah pendek atau isi nama pembuat akun otomatis; pindahkan petunjuk adat ke atas daftar adat.
- Tampilkan galat per isian.
- Ganti label tombol saat memproses ("Menyusun rencana…").
- Naikkan "Fokus minggu ini" ke atas dan jadikan tiap butir tautan ke tugasnya; tambah banner pertama kali: apa yang sudah dibuat dan satu tombol "Mulai dari checklist".

**Kesenjangan ekspektasi.** Ekspektasi: "rencana otomatis" yang personal (BRIEF modul 0 menyebut adat dan penyesuaian AI). Kenyataan: rencana umum; adat hanya disimpan. Sisi positif yang perlu dilindungi: pembuatan atomik yang membuat checklist, rundown, dan anggaran sekaligus adalah momen terbaik di seluruh perjalanan.

---

## Fase 3. Mengerjakan checklist (hari 1 sampai 7)

**Tujuan.** Tahu tugas apa yang harus dikerjakan sekarang dan menandainya selesai dengan cepat di HP.

**Aksi.**
- Membuka tab Checklist dan menggulir ke tahap yang relevan.
- Membaca tugas dan keterangan; membuka dan menandai berkas administrasi (draf).
- Memilih status "Selesai" lalu mengetuk "Simpan status".
- Menambah tugas sendiri dan memilih penanggung jawab.
- Menambah lampiran (misalnya foto penawaran).

**Touchpoint.** Halaman checklist (`/app/w/[id]/checklist`), form tambah tugas, baris tugas, unggah lampiran, tab modul.

**Pikiran.** Dari mana saya mulai? Tahap mana yang berlaku untuk kami sekarang? Kenapa tugas 12 bulan masih muncul padahal acara 7 bulan lagi? Apakah sudah tersimpan? Daftar berkas KUA ini boleh dipercaya?

**Perasaan.** Terbantu di awal, lalu kewalahan, lalu ragu pada isi draf, lalu puas saat progres naik.

**Titik masalah.**
- Menggulir 35 sampai 38 tugas dalam satu halaman tanpa lompatan ke tahap sekarang, tanpa lipatan untuk tahap selesai, dan tanpa saringan "Tugas Anda" (`src/app/app/w/[weddingId]/checklist/page.tsx`, `src/features/checklist/schema.ts` `groupByStage`; 33 tugas umum di `src/templates/general.ts` ditambah 2 sampai 5 berkas administrasi).
- Mengetuk dua kali untuk menyelesaikan satu tugas: pilih status di dropdown lalu "Simpan status"; sukses tidak diumumkan, hanya galat yang ditampilkan (`src/features/checklist/item-row.tsx`).
- Menghadapi tiap kartu dengan lima kontrol bagi editor (input berkas lampiran, status, catatan, "Simpan status", "Ubah"), sehingga 35 kartu sangat panjang di HP (`item-row.tsx`, `src/features/attachments/attachment-list.tsx` `UploadField` selalu tampil bagi editor).
- Membaca tenggat yang tidak jujur: tugas tahap 12 dan 9 bulan diberi tenggat hari ini dan tidak pernah berstatus "Terlambat" karena tenggatnya dipaksa sama dengan hari ini (`src/features/onboarding/plan.ts` `dueDate`; `checklist/page.tsx` `overdue = dueDate < today`).
- Menghapus tugas lewat dialog `window.confirm` bawaan browser, yang kecil dan beda gaya di HP (`item-row.tsx`).

**Peluang.**
- Ganti dropdown dan tombol simpan dengan satu kotak centang berukuran sentuh 44px yang langsung menyimpan.
- Buka otomatis tahap yang berlaku, lipat tahap lain, dan beri saringan "Tugas saya".
- Sembunyikan unggah lampiran di balik "Ubah" atau ikon klip.
- Tandai tahap yang sudah terlewat dari jadwal ideal dengan satu kalimat ("Tahap ini lebih awal dari jadwal Anda; tenggat diatur hari ini").

**Kesenjangan ekspektasi.** Ekspektasi: daftar bertahap yang tahu posisi kami. Kenyataan: daftar lengkap dari bulan ke-12 untuk semua orang. Dibalik itu, kejujuran label "Draf, belum direviu" pada berkas administrasi melebihi ekspektasi (prinsip 4 produk terpenuhi). Lindungi itu.

---

## Fase 4. Merapikan rundown (hari 2 sampai 10)

**Tujuan.** Menyesuaikan susunan acara hari H agar bisa dibagikan ke keluarga.

**Aksi.**
- Membuka tab Rundown dan membaca sesi (Akad nikah, Resepsi).
- Membuka "Ubah" pada satu acara, mengganti jam, PIC, lokasi.
- Menambah acara baru.

**Touchpoint.** Halaman rundown (`/app/w/[id]/rundown`), form tambah acara, baris acara.

**Pikiran.** Apakah jam 08.00 dan 11.00 ini sudah benar atau sekadar contoh? Bagaimana menggeser seluruh resepsi satu jam? Bisakah saya kirim ini ke MC?

**Perasaan.** Senang melihat susunan sudah ada, lalu ragu pada angka, lalu jenuh mengubah satu per satu.

**Titik masalah.**
- Mengira jam contoh adalah fakta: jam template (akad 08.00, resepsi 11.00) tampil sama seperti isian pengguna, tanpa label draf, padahal checklist berkas diberi label draf (`src/templates/general.ts`, `src/features/rundown/item-row.tsx`, `messages/id.json` `rundown`).
- Mengubah jam satu per satu: menggeser satu sesi berarti membuka "Ubah" di tiap acara (5 sampai 6 acara per sesi) dan mengisi tanggal ditambah jam penuh, tidak ada penggeseran sekaligus dan tidak ada isian jam saja (`src/features/rundown/item-fields.tsx` `datetime-local`, `src/features/rundown/actions.ts`).
- Membagikan rundown tanpa cara keluar: tidak ada ekspor atau tampilan cetak (PDF dijadwalkan Fase 2, `docs/SPEC.md` bagian 3), padahal tujuan akhirnya panitia (`rundown/page.tsx`).
- Melihat "Jam belum diisi" di semua baris bila tanggal belum pasti, tanpa jalan memberi jam sebelum tanggal ada (`messages/id.json` `rundown.noTime`, `src/features/onboarding/plan.ts` `at()` bernilai null bila tanpa tanggal).

**Peluang.**
- Tandai jam hasil template dengan lencana "Contoh, sesuaikan" sampai diubah.
- Tambah aksi "Geser semua jam sesi" dan izinkan isian jam saja.
- Tambah tampilan cetak sederhana yang ramah panitia (tanpa modul baru: gaya cetak untuk halaman yang sama).

**Kesenjangan ekspektasi.** Ekspektasi: rundown siap dibagikan. Kenyataan: bagus untuk disusun, belum untuk dibagikan.

---

## Fase 5. Mengisi anggaran dan pembayaran (hari 3 sampai 14)

**Tujuan.** Memahami ke mana uang akan pergi dan mencatat DP atau pelunasan vendor.

**Aksi.**
- Membuka tab Anggaran di laptop dan membaca ringkasan lalu 11 kategori.
- Mengganti nama item "Perkiraan awal" dan mengubah estimasi.
- Menambah item per orang (katering) memakai perkiraan tamu.
- Membuka "Jadwal pembayaran", menambah DP dengan jatuh tempo.
- Menandai pembayaran lunas dengan tanggal dan cara bayar.

**Touchpoint.** Halaman anggaran (`/app/w/[id]/anggaran`), jadwal pembayaran (`/app/w/[id]/anggaran/pembayaran`), kartu anggaran dan pembayaran di dasbor.

**Pikiran.** Apa bedanya "Terikat", "Dibayar", dan "Estimasi"? Kenapa tertulis 0% terpakai padahal DP sudah dijadwalkan? Kenapa ada dua blok angka yang sama? Kenapa semua item bernama "Perkiraan awal"? Di mana saya melihat pembayaran untuk kategori ini?

**Perasaan.** Percaya diri (angka tabular rata kanan jelas), lalu bingung (istilah), lalu waspada (peringatan merah), lalu lega saat menandai lunas.

**Titik masalah.**
- Menafsirkan istilah "Terikat" tanpa penjelasan inline: hanya subjudul kecil "Sudah dibayar dan dijadwalkan" pada ringkasan, tidak pada kartu kategori dan item (`src/app/app/w/[weddingId]/anggaran/page.tsx`, `messages/id.json` `budget.row.committed`).
- Membaca dua ukuran berbeda sebagai satu: "% terpakai" dihitung dari yang sudah dibayar, sedangkan peringatan "Melebihi estimasi" dihitung dari yang dibayar plus dijadwalkan (`src/features/budget/calc.ts` `percentUsed(realized, estimate)` melawan `over` dari `committed`), sehingga bisa tampil 0% terpakai bersama pesan merah.
- Melihat angka yang sama dua kali di hari pertama: tiap kategori menampilkan blok angka, lalu satu item "Perkiraan awal" dengan blok angka identik (`anggaran/page.tsx` memanggil `figures(category)` dan `figures(line)`; `supabase/migrations/20261117000200_create_wedding_with_plan.sql` membuat satu item per kategori).
- Mengosongkan seluruh anggaran bila total tidak diisi: hint "Boleh dikosongkan", lalu 11 kategori berisi "Belum ada estimasi" tanpa ajakan mengisi (`messages/id.json` `weddings.create.totalBudgetHint`, `budget.usedUnknown`).
- Berpindah halaman untuk melihat pembayaran per item: halaman anggaran tidak memuat daftar pembayaran per item, dan menambah pembayaran harus memilih ulang item dari daftar 11 "Kategori · Perkiraan awal" (`anggaran/page.tsx`, `pembayaran/page.tsx` `itemOptions`, `src/features/budget/payment-forms.tsx`).
- Menemukan jadwal pembayaran hanya lewat tautan kecil di kepala halaman anggaran: tidak ada tab, dan butir "Pembayaran terdekat" di dasbor tidak bisa diketuk (`anggaran/page.tsx`, `dasbor/page.tsx`, `src/app/app/w/[weddingId]/layout.tsx`).
- Menghitung per orang dengan perkiraan tamu yang tidak bisa diubah (lihat Fase 7), sementara item "Ikut perkiraan tamu (N)" bergantung padanya (`src/features/budget/budget-forms.tsx`).

**Peluang.**
- Ganti "Terikat" dengan "Dibayar + dijadwalkan" dan beri satu bar dua segmen (dibayar, dijadwalkan).
- Satukan arti persen dan peringatan.
- Sembunyikan blok angka item bila kategori hanya punya satu item.
- Tampilkan pembayaran di bawah item dan tombol "Tambah pembayaran" dengan item terisi.

**Kesenjangan ekspektasi.** Ekspektasi: "uang terbaca tanpa ragu" (prinsip 2 produk). Kenyataan: tampilan tabular dan status bagus, tetapi tiga istilah dan dua ukuran persen membuat angka terbaca dengan ragu. Ini pembeda produk, jadi kesenjangannya paling mahal di sini.

---

## Fase 6. Mengundang pasangan dan panitia (hari 2 sampai 14)

**Tujuan.** Pasangan ikut bekerja di wedding yang sama; keluarga mendapat bagian tugas.

**Aksi.**
- Membuka tab Anggota di laptop.
- Memasukkan email pasangan dan mengganti peran dari "Panitia" ke "Owner".
- Mengirim undangan, menyalin tautan bila email tidak terkirim.
- Mengundang kerabat sebagai panitia dan memilih izin per modul.
- Menugaskan tugas checklist ke panitia.

**Touchpoint.** Halaman anggota (`/app/w/[id]/pengaturan/anggota`), email undangan, tautan `/gabung/[token]`, dropdown penanggung jawab di checklist.

**Pikiran.** Apakah pasangan saya akan dapat email? Peran mana untuk pasangan? Kenapa ada izin "Vendor", "Tamu", "Undangan", "Hari H" padahal belum ada? Apakah panitia dapat kabar saat saya beri tugas?

**Perasaan.** Netral, lalu ragu (banyak pilihan), lalu cemas (tautan hanya tampil sekali), lalu senang saat pasangan masuk.

**Titik masalah.**
- Memilih peran yang salah secara bawaan: pilihan awal adalah "Panitia", padahal undangan pertama bagi pasangan adalah "Owner" (`src/features/members/invite-form.tsx` `useState("collaborator")`).
- Menimbang enam izin per modul padahal empat modul tidak punya layar (vendor, tamu, undangan, hari H) (`src/features/members/permission-fields.tsx`, `src/features/members/schema.ts` `PHASE_ONE_MODULE_KEYS`).
- Mengandalkan tautan yang hanya tampil sekali bila email tidak dikonfigurasi: tautan harus disalin saat itu juga (`messages/id.json` `members.invite.created` dan `notEmailed`, `src/features/members/actions.ts`).
- Menugaskan tanpa pemberitahuan: tidak ada email atau penanda ke penanggung jawab; satu-satunya email aplikasi adalah undangan (`src/lib/email/templates.ts` hanya `memberInviteEmail`).
- Menugaskan ke orang yang namanya kosong ditampilkan sebagai "?" (`checklist/page.tsx` `member.name || "?"`).

**Peluang.**
- Atur pilihan awal sesuai pertanyaan "Undang siapa?" (pasangan atau keluarga).
- Tampilkan hanya izin untuk modul yang sudah ada.
- Biarkan tautan tampil kembali selama undangan menunggu, dengan tombol salin.
- Beri tahu penanggung jawab lewat email saat ditugasi.

**Kesenjangan ekspektasi.** Ekspektasi: "undang pasangan" adalah satu langkah. Kenyataan: formulir izin lengkap yang dirancang untuk panitia. Yang tidak terkirim (email) disikapi jujur oleh teks; itu patut dipertahankan.

---

## Fase 7. Menyesuaikan rencana (hari 8 sampai 14)

**Tujuan.** Memperbaiki hal yang berubah: tanggal jadi pasti, total anggaran direvisi, jumlah tamu bertambah.

**Aksi.**
- Mencari tempat mengubah tanggal acara, total anggaran, atau perkiraan tamu.
- Mengubah estimasi per item satu per satu sebagai pengganti.
- Berpindah-pindah tab mencari pengaturan wedding.

**Touchpoint.** Tab modul (Dasbor, Checklist, Rundown, Anggaran, Anggota, Semua wedding), kartu anggaran di dasbor.

**Pikiran.** Di mana saya mengubah tanggal? Apakah saya harus membuat wedding baru dan kehilangan semuanya? Kalau tanggal berubah, apakah tenggat dan jam rundown ikut bergeser?

**Perasaan.** Terjebak, frustrasi, takut kehilangan pekerjaan.

**Titik masalah.**
- Mencari pengaturan yang tidak ada: tidak ada layar atau action yang mengubah tanggal, total anggaran, jumlah tamu, kota, atau nama setelah wedding dibuat; satu-satunya tulisan ke tabel `weddings` ada di fungsi pembuatan (`src/features/weddings/actions.ts` memanggil `create_wedding`; tidak ada `.update` pada `weddings` di `src/features`). Folder `pengaturan` hanya berisi `anggota`, padahal SPEC bagian 3 menjanjikan "Data wedding" di sana.
- Mengunci data yang dipakai modul lain: perkiraan tamu menggerakkan item per orang dan total anggaran menggerakkan "Sisa anggaran", tetapi keduanya tak bisa direvisi (`src/features/budget/queries.ts`, `src/features/dashboard/queries.ts`).
- Membiarkan tenggat checklist dan jam rundown basi bila tanggal berubah: tidak ada hitung ulang (SPEC mencatat tenggat dihitung mundur dari tanggal saat pembuatan, `docs/SPEC.md` 6.1; `plan.ts` hanya dipanggil dari wizard).

**Peluang.**
- Tambah bagian "Data wedding" di `pengaturan` untuk mengubah total anggaran dan perkiraan tamu (aman, tanpa efek samping).
- Untuk tanggal, tawarkan "Hitung ulang tenggat checklist dan jam rundown?" dengan pratinjau sebelum diterapkan.

**Kesenjangan ekspektasi.** Ekspektasi: "semuanya bisa diubah nanti" (kalimat pembuka wizard, `messages/id.json` `weddings.create.lead`). Kenyataan: tidak bisa. Ini janji tertulis yang terlanggar, jadi kesenjangan terbesar di peta ini.

---

## Momen penentu (moments of truth)

1. **First moment: dasbor pertama setelah "Buat wedding dan susun rencana"** (`/app/w/[id]/dasbor`). Pasangan melihat hitung mundur rose, 0%, anggaran terisi, dan fokus minggu ini. Bila terasa personal dan jelas langkah berikutnya, kepercayaan terbentuk. Hari ini momen ini kuat di tampilan (hitung mundur, kartu) tetapi lemah di arah ("apa berikutnya" paling bawah, butir tidak bisa diketuk). Rujukan: Fase 2.
2. **Second moment: pertama kali membaca anggaran dan menandai satu pembayaran lunas** (`/anggaran`, `/anggaran/pembayaran`). Ini pembeda produk (BRIEF: keuangan serius). Bila angka dan istilah jelas, produk menang atas spreadsheet; bila "Terikat" dan dua persen membingungkan, pengguna kembali ke spreadsheet. Rujukan: Fase 5.
3. **Momen pemulihan/kegagalan: tanggal atau anggaran perlu diubah** (tidak ada route). Pemulihan yang baik di sini menghasilkan loyalitas lebih besar daripada kelancaran; saat ini tidak ada pemulihan sama sekali. Rujukan: Fase 7.

## Ringkasan kesenjangan ekspektasi

| Fase | Ekspektasi (inferensi) | Kenyataan (kode) | Arah |
|---|---|---|---|
| 1 | Produk siap pakai | "Sedang dibangun", tanpa tombol daftar (`src/app/page.tsx`) | Mengecewakan |
| 2 | Rencana personal sesuai adat | Template umum; adat disimpan saja (`plan.ts`) | Mengecewakan, diredam hint |
| 2 | Rencana otomatis terbentuk | Checklist, rundown, anggaran dibuat sekaligus | **Melampaui** |
| 3 | Daftar tahu posisi kami | Semua tahap dari bulan ke-12 | Mengecewakan |
| 3 | Berkas resmi dipercaya | Diberi label draf jujur | **Melampaui** |
| 4 | Rundown siap dibagikan | Tanpa ekspor, jam contoh tanpa label | Mengecewakan |
| 5 | Uang terbaca tanpa ragu | Tabular rapi, tetapi tiga istilah dan dua persen | Campuran |
| 6 | Undang pasangan satu langkah | Form izin enam modul, bawaan "Panitia" | Mengecewakan |
| 7 | "Bisa diubah nanti" | Tidak ada layar ubah data wedding | **Gagal** |

---

## Peta kedua: anggota undangan (keluarga atau panitia) lewat `/gabung/[token]`

**Persona (asumsi).** Kerabat atau teman yang diundang owner sebagai panitia, kemungkinan dari lintas usia (`PRODUCT.md`: orang tua dan panitia ikut memakai), membuka tautan dari email atau pesan di HP. **Skenario:** menerima tautan, masuk atau daftar, bergabung, lalu mengerjakan tugas yang diberikan. Semua isi di bawah **[Inferensi]**.

| Fase | Aksi | Touchpoint (route) | Pikiran | Perasaan |
|---|---|---|---|---|
| A. Menerima undangan | Membuka email atau tautan; mengetuk tautan | Email undangan (`src/lib/email/templates.ts`), `/gabung/[token]` | Siapa yang mengundang? Ini aman? | Curiga, penasaran |
| B. Masuk atau daftar | Dialihkan ke form masuk; mengetuk "Daftar"; mengisi form; membuka email konfirmasi | `/masuk?lanjut=/gabung/...`, `/daftar`, `/auth/callback` | Kenapa harus buat akun? Pakai email yang mana? | Terganggu, bingung |
| C. Bergabung | Mengetuk "Gabung" | `/gabung/[token]` | Apakah ini wedding yang benar? | Ragu, lalu lega |
| D. Mulai bekerja | Mendarat di halaman Anggota; mencari tugas; membuka checklist; mengubah status tugasnya | `/app/w/[id]/pengaturan/anggota`, `/checklist` | Di mana tugas saya? Kenapa ada tab yang tidak bisa saya buka? | Tersesat, lalu terbantu |

**Titik masalah (bukti kode).**
- Melihat form masuk generik tanpa konteks undangan: pengalihan membawa `lanjut` tetapi halaman masuk dan daftar tidak menyebut bahwa pengguna sedang menerima undangan (`src/features/auth/session.ts`, `src/app/(auth)/masuk/page.tsx`, `src/app/(auth)/daftar/page.tsx`).
- Menebak email yang diundang: email wajib sama dengan undangan, tetapi hal itu baru ketahuan setelah mengetuk "Gabung" (galat `invite_email_mismatch`), dan halaman tidak memberi tahu email yang dituju (`src/features/members/join-form.tsx`, `messages/id.json` `join.errors.invite_email_mismatch`; email undangan memang menyebut "alamat email ini", `src/lib/email/templates.ts`, tetapi tidak halaman daftar).
- Menekan "Gabung" tanpa tahu wedding siapa: teks hanya "ikut mengelola persiapan sebuah pernikahan" tanpa nama wedding atau pengundang (`messages/id.json` `join.lead`, `src/app/gabung/[token]/page.tsx`).
- Mendarat di halaman Anggota setelah bergabung, bukan di tugas sendiri (`src/features/members/actions.ts` `acceptInvite` mengarahkan ke `membersPath`).
- Menjumpai tab yang tidak boleh dibuka: tab Anggaran, Anggota, dan lainnya selalu tampil; baru setelah diketuk muncul "Anda tidak punya akses" (`src/app/app/w/[weddingId]/layout.tsx`, `src/components/wedding-nav.tsx`, `messages/id.json` `checklist.noAccess`, `budget.noAccess`).
- Mengerjakan tugas tanpa pemberitahuan penugasan: tugas bertanda "Tugas Anda" hanya terlihat di checklist (`src/features/checklist/item-row.tsx`), tidak ada email, tidak ada di dasbor.
- Mengetuk dua kali untuk menandai tugas selesai (sama dengan Fase 3, `item-row.tsx`), dengan teks 14px yang kecil bagi pengguna lanjut usia (`DESIGN.md` body 0.875rem).

**Momen penentu:** menekan "Gabung" dan apa yang tampil sesudahnya.

**Peluang.**
- Tampilkan nama wedding dan pengundang pada halaman gabung (butuh pratinjau undangan di sisi server).
- Sebutkan email yang diundang di halaman masuk dan daftar saat `lanjut` menuju `/gabung/`.
- Arahkan anggota baru ke dasbor atau checklist dengan filter "Tugas saya".
- Sembunyikan tab tanpa akses.

**Kesenjangan ekspektasi.** Ekspektasi: "saya diminta mengerjakan satu hal". Kenyataan: saya harus membuat akun, menebak email, lalu mencari sendiri hal itu.

---

## Yang sudah berjalan baik (jangan dirusak)

Bukti dari kode, dinilai sebagai kekuatan:
- Pembuatan wedding atomik dalam satu transaksi (`src/features/weddings/actions.ts`, migrasi `20261117000200_create_wedding_with_plan.sql`).
- Tautan masuk yang aman: `lanjut` dibersihkan dan dipertahankan lewat daftar, masuk, dan konfirmasi email (`src/lib/redirects.ts`, `src/features/auth/actions.ts`); bergabung memerlukan ketukan tombol, bukan otomatis saat halaman dibuka (`src/app/gabung/[token]/page.tsx`).
- Label draf pada berkas administrasi dan tanda "Perkiraan" pada tanggal rentang (`checklist.draft`, `dashboard.countdown.estimate`).
- Status berwarna selalu disertai teks (terlambat, melebihi estimasi); target sentuh 44px pada navigasi dan form; label form dan `aria-current` pada tab (`src/components/wedding-nav.tsx`).
- Galat jelas dalam bahasa Indonesia yang sopan, termasuk galat undangan yang spesifik (`messages/id.json` `join.errors`).

---

## Prioritas peluang UI/UX (maksimal 8, hanya modul yang sudah dibangun)

Urutan = dampak pengguna dikali kelayakan. Penanda: **[Blok beta]** bila sebaiknya selesai sebelum pengguna nyata mencoba; **[Susulan]** bila bisa menyusul. Catatan: ini tidak menambah modul; butir 3 butuh satu action server kecil dan butir 6 butuh satu pratinjau undangan di sisi server.

1. **Ubah dasbor menjadi "apa berikutnya" [Blok beta].** Pindahkan "Fokus minggu ini" ke atas; jadikan butir tugas dan pembayaran tautan ke checklist dan pembayaran; tambah banner pertama kali ("N tugas, 2 sesi, 11 kategori sudah dibuat. Mulai dari checklist") dan tampilkan "5 dari N" bila lebih. File: `src/app/app/w/[weddingId]/dasbor/page.tsx`, `src/features/dashboard/summary.ts`, `messages/id.json` (`dashboard`).
2. **Centang satu ketukan dan fokus tahap sekarang di checklist [Blok beta].** Ganti dropdown dan "Simpan status" dengan kotak centang yang langsung menyimpan; buka tahap yang berlaku, lipat tahap selesai atau jauh; saringan "Tugas saya"; pindahkan unggah lampiran ke "Ubah"; tandai tahap yang sudah terlewat dari jadwal. File: `src/features/checklist/item-row.tsx`, `src/app/app/w/[weddingId]/checklist/page.tsx`, `src/features/checklist/schema.ts` (`groupByStage`), `src/features/attachments/attachment-list.tsx`, `messages/id.json` (`checklist`).
3. **Tutup jalan buntu: ubah data wedding [Blok beta].** Bagian "Data wedding" di `pengaturan` untuk total anggaran, perkiraan tamu, kota, nama; untuk tanggal, tawarkan hitung ulang tenggat dan jam dengan pratinjau. File: `src/app/app/w/[weddingId]/pengaturan/` (halaman baru dalam route yang sudah ada), `src/features/weddings/actions.ts`, `src/features/onboarding/plan.ts`, `src/app/app/w/[weddingId]/layout.tsx` (tautan), `messages/id.json`.
4. **Rapikan pintu masuk dan konfirmasi [Blok beta].** Tombol Daftar dan Masuk di halaman depan; pesan cek email dengan alamat dan "Kirim ulang"; empty state `/app` satu tombol utama dan buka langsung bila hanya satu wedding; label "Menyusun rencana…" saat memproses wizard. File: `src/app/page.tsx`, `src/features/auth/auth-form.tsx`, `src/features/auth/actions.ts`, `src/app/app/page.tsx`, `src/features/weddings/create-wedding-form.tsx`, `messages/id.json` (`home`, `auth`, `weddings`).
5. **Jernihkan angka anggaran [Blok beta].** Ganti "Terikat" dengan "Dibayar + dijadwalkan" dan satukan arti persen dan peringatan (satu bar dua segmen); sembunyikan blok angka item bila kategori punya satu item; tampilkan pembayaran per item dengan "Tambah pembayaran" yang item-nya terisi; CTA mengisi total bila kosong. File: `src/app/app/w/[weddingId]/anggaran/page.tsx`, `src/features/budget/calc.ts` (hanya bila arti persen berubah), `src/features/budget/payment-forms.tsx`, `src/app/app/w/[weddingId]/anggaran/pembayaran/page.tsx`, `messages/id.json` (`budget`, `payments`).
6. **Jalur anggota undangan [Susulan].** Halaman gabung menampilkan nama wedding, pengundang, dan email tujuan; halaman masuk dan daftar menyebut konteks undangan; setelah gabung arahkan ke dasbor atau checklist "Tugas saya"; sembunyikan tab tanpa akses. File: `src/app/gabung/[token]/page.tsx`, `src/features/members/actions.ts`, `src/features/members/queries.ts`, `src/app/(auth)/masuk/page.tsx`, `src/app/(auth)/daftar/page.tsx`, `src/app/app/w/[weddingId]/layout.tsx`, `src/components/wedding-nav.tsx`, `messages/id.json` (`join`).
7. **Rundown yang jujur dan mudah digeser [Susulan].** Lencana "Contoh, sesuaikan" pada jam template; aksi "Geser semua jam sesi" dan isian jam saja; gaya cetak untuk panitia. File: `src/features/rundown/item-row.tsx`, `src/features/rundown/item-fields.tsx`, `src/features/rundown/actions.ts`, `src/app/app/w/[weddingId]/rundown/page.tsx`, `messages/id.json` (`rundown`).
8. **Formulir undangan dan wizard yang lebih ringan [Susulan].** Pilihan awal "Undang pasangan" dan hanya izin modul yang ada; tautan undangan menunggu bisa disalin ulang; galat wizard per isian dan petunjuk adat di atas pilihan. File: `src/features/members/invite-form.tsx`, `src/features/members/permission-fields.tsx`, `src/app/app/w/[weddingId]/pengaturan/anggota/page.tsx`, `src/features/weddings/create-wedding-form.tsx`, `messages/id.json` (`members`, `weddings`).

## Keterbatasan dan validasi berikutnya

- **Tidak ada data pengguna.** Setiap perasaan dan pikiran di atas adalah dugaan. Urutan prioritas bisa berubah setelah wawancara.
- **Perilaku runtime tidak dijalankan.** Peta dibuat dari membaca kode, bukan dari mencoba aplikasi; waktu muat di 3G dan tampilan HP belum diamati.
- **Belum dipetakan:** layar yang menunggu fase berikutnya, email pengingat, dan peran crew/tamu.
- **Langkah berikut yang disarankan:** wawancara 5 pasangan yang sedang menyiapkan pernikahan, uji coba 3 tugas (daftar sampai dasbor, centang tugas, catat DP) dengan prototipe butir 1 sampai 5, dan lokakarya penyelarasan singkat dengan tim sebelum beta.
