# Mireva: Council critique dan usulan layout

Peran: kritikus desain dan penyusun layout. Lensa: Design Council (Ive, Rams, Hadid, Ingels, Norman). Format layout: Layout Composer dari skill `design-superpowers:design`.

## 0. Dasar dan batas

- **Tingkat kematangan: L1.** `DESIGN.md` ada. Tidak ada `.ds-context.md` dan tidak ada adapter Figma. Saya bekerja dari `DESIGN.md` dan kode yang mengimplementasikannya. Saya **tidak** memeriksa berkas Figma apa pun, dan tidak mengklaim "pola yang sudah ada di Figma".
- **Aturan kerja.** Tidak ada komponen DS baru yang diusulkan. Kekurangan dicatat sebagai *gap note* (bagian 4), menunggu persetujuan Anda sebelum dikirim ke `/ds-make`. Semua usulan memakai token yang ada, `Card`, `Button`, `Input`, `Label`, `Alert`, dan delapan warna ember.
- **Screenshot.** `.impeccable/review/desktop.png` dan `mobile.png` adalah pratinjau statis sintetis ("data contoh"). Pratinjau itu tidak sama dengan dasbor yang dikirim: ia menampilkan kartu ember anggaran (Katering, Dekor, Busana) di dasbor, padahal `dasbor/page.tsx` tidak merendernya; tab "Semua wedding" tidak muncul; hurufnya tampak sans cadangan, bukan Bricolage. Karena itu kritik dasbor, checklist, dan daftar wedding di bawah **berasal dari kode**, bukan dari screenshot. `auth-*.png` adalah tangkapan nyata (Bricolage terlihat pada "Masuk" dan "Daftar").
- **Tidak dijalankan.** Saya tidak menjalankan aplikasi di browser. Angka kontras dihitung dari nilai OKLCH token (skrip konversi OKLCH ke sRGB, rumus WCAG 2.x). Tinggi halaman dalam piksel adalah **perkiraan dari kode**, bukan pengukuran.
- **Bukti hitung (grep di `src`).** Resep kartu tulis-tangan `rounded-xl border bg-card shadow-card` muncul 18 kali di 13 berkas; komponen `Card` (`src/components/ui/card.tsx`) diimpor 0 kali. `h-11` muncul 86 kali. `<select>` 12, `<details>` 10, `window.confirm` 6. Baris `text-sm text-destructive` 12, sedangkan `Alert` dipakai di 5 berkas. `lucide-react` terpasang tetapi diimpor 0 kali (aplikasi belum punya ikon sama sekali).

## 1. Council critique

### Papan skor

| Lensa | Skor | Satu kalimat |
|---|---|---|
| Ive: kejujuran material | **4 / 5** | Token OKLCH, bayangan hijau, Bricolage, dan angka tabular koheren; permukaan kartu belum satu resep. |
| Rams: ekonomi | **3 / 5** | Skala huruf nyaris tiga langkah, tetapi baris checklist menampilkan lima kelompok kontrol per tugas. |
| Hadid: aliran | **3 / 5** | Struktur tab jelas, tetapi tab "Semua wedding" merusak orientasi dan "Fokus minggu ini" ada di dasar dasbor. |
| Ingels: kesenangan | **3 / 5** | Ember warna adalah gerakan khas yang bagus; keadaan kosong masih paragraf abu-abu. |
| Norman: kejelasan | **3 / 5** | Label, target 44px, dan kontras kuat; dua masalah P1 pada nav dan status tugas. |
| **Total** | **16 / 25** | |

Kontras teks yang saya hitung semuanya lulus AA: `muted-foreground` di atas `background` 6,49:1, di atas `muted` 6,00:1; `destructive` di atas `card` 6,60:1; `warning` 6,13:1; teks `bloom-foreground` di atas panel bloom 5,92:1; `primary-foreground` di atas primary 8,46:1; tinta ember di atas tint 6,71 sampai 7,84:1 untuk kedelapan ember. Batas field `--input` terhadap kartu 3,84:1 (lulus 3:1 untuk komponen UI).

### Ive: material dan finis (4/5)

Materialnya adalah cahaya siang di layar HP, dan sistemnya jujur terhadap itu: tidak ada mode gelap (`globals.css:102-106` menjelaskan alasannya), bayangan diwarnai hue cangkang (`--shadow-card`), tinta teks hijau tua alih-alih hitam, angka Rupiah tabular. Radius 12px konsisten sebagai nada.

Yang mengurangi finis:
- **Satu bahan, dua resep.** `Card` memakai `ring-1 ring-border` dan padding 20px (`card.tsx:14`, sesuai `DESIGN.md`), tetapi semua layar memakai salinan tulis-tangan dengan `border` dan `p-4` (16px) atau `p-3`. Di dasbor, panel bloom `p-5` (`dasbor/page.tsx:67`) bersebelahan dengan kartu progres `p-4` (`:89`) dalam satu baris grid, sehingga teks awal mereka tidak sejajar.
- **Dokumen dan token tidak sama.** `DESIGN.md:23` mendefinisikan `field-edge` sebagai `oklch(0.8 0.035 150)` (kontras hanya 1,82:1 terhadap kartu), sedangkan `globals.css:125` memakai `--input: oklch(0.6 0.04 150)` (3,84:1). Kode benar; dokumen usang. `DESIGN.md` juga menyebut kontrol 40px, padahal kode menimpa hampir semuanya menjadi 44px.
- **Batang pemakaian ember terang.** Isi ember 1, 2, 6, 7, 8 terhadap trek `muted` hanya 1,88 sampai 2,45:1 (di bawah 3:1 untuk grafik). Aman karena selalu ditemani teks "% terpakai", tetapi jangan pernah dipakai sendirian untuk membawa informasi.

**Perbaikan paling material:** satukan resep permukaan. Pakai `Card` (20px, ring) untuk permukaan baru dan migrasikan dasbor lebih dulu; sinkronkan `DESIGN.md` dengan token (perubahan #7 dan #8).

### Rams: ekonomi (3/5)

Skala huruf mendekati tiga langkah: `text-sm` 111 kali, `text-lg` 15, `text-3xl` 8, dengan sedikit `text-xs`, `text-xl`, `text-base`. Itu disiplin yang baik.

Yang gagal uji pengurangan:
- **`ItemRow` (`checklist/item-row.tsx`).** Setiap tugas bagi editor menampilkan judul, meta, keterangan, daftar lampiran *plus* kolom unggah (`attachment-list.tsx:209-239`), formulir status (select, catatan, tombol) dan pembuka "Ubah". Dengan 50 tugas, itu sekitar 250 kontrol di satu halaman. Tidak ada yang rusak bila sebagian besar disembunyikan sampai diminta.
- **Dua cara menampilkan galat.** `Alert` destructive di formulir auth, anggota, dan buat-wedding; paragraf merah polos di checklist, rundown, lampiran, anggaran (12 baris `text-sm text-destructive`).
- **Dasbor: lima angka berbobot sama** (`dasbor/page.tsx:131-148`): total, dialokasikan, terikat, dibayar, sisa. Pembaca harus menghitung sendiri mana yang penting.
- **Komponen mati.** `Card` diimpor 0 kali; `summaryClass` ada di `form-styles.ts` tetapi checklist dan rundown mengetik ulang kelasnya.
- **Dekorasi.** Deret delapan titik di header auth (`auth-shell.tsx:11-15`), lihat ketegangan Rams vs Ingels.

**Perbaikan paling material:** ubah `ItemRow` menjadi satu baris ringkas dengan pengungkapan bertahap (perubahan #4 dan #5).

### Hadid: aliran (3/5)

Struktur dasarnya sederhana dan terbaca: header hijau, tab modul, satu kolom.

- **Tab ganda aktif (P1, bug).** `WeddingNav` menandai aktif bila `pathname === href || pathname.startsWith(href + "/")` (`wedding-nav.tsx:26`). Layout wedding menaruh `{ href: "/app", label: "Semua wedding" }` di daftar tab (`w/[weddingId]/layout.tsx:16`). Setiap halaman wedding berawalan `/app/`, jadi tab itu **selalu ikut aktif**: dua tab berisi hijau pekat dan dua `aria-current="page"`. Lebih buruk, `ref` aktif dipasang ke tab terakhir (`:31`), jadi `scrollIntoView` di HP selalu menggeser strip ke "Semua wedding", menjauh dari modul yang sedang dibuka. Ini dari pembacaan kode; belum saya reproduksi di browser. Pratinjau sintetis tidak menunjukkannya karena tab itu dihilangkan dari gambar.
- **Kategori salah.** Tab adalah modul wedding ini; "Semua wedding" meninggalkan konteks. Logo "Mireva" sudah menaut ke `/app` (`app/layout.tsx:14`), jadi tab itu juga duplikat.
- **Urutan dasbor menyalahi tujuan produk.** `PRODUCT.md` menyatakan berhasil bila pasangan "tahu apa yang harus dikerjakan minggu ini". "Fokus minggu ini" ada di blok keempat (`dasbor/page.tsx:206`), sekitar 1.300px dari atas di 390px (perkiraan). Anggaran dan pembayaran mendahuluinya.
- **Jalan buntu.** Baris fokus, baris pembayaran, dan kartu progres bukan tautan. Prinsip produk 1 ("terhubung ke modul lain") tidak terpenuhi.
- **Lebar.** Dasbor memakai kolom 768px, jadi di 1280px sekitar 40% lebar layar kosong (lihat `desktop.png`, kolom 272 sampai 1008). Mekanisme `data-wide` (lebar 1024px) sudah ada dan dipakai `anggaran/page.tsx:102`, tetapi dasbor tidak memakainya.
- **Ambang pertama.** Layar pertama setelah daftar adalah `/app`, dan keadaan kosongnya satu kalimat abu-abu (`app/page.tsx:31`).

**Perbaikan paling material:** hapus tab "Semua wedding" dari strip modul (perubahan #1), lalu naikkan "Fokus minggu ini" dan jadikan tautan (#2).

### Ingels: kesenangan (3/5)

Gerakan khasnya nyata dan fungsional: ember warna per kategori (titik, judul tint, batang) di `anggaran/page.tsx:146-158`, dan panel bloom sebagai satu-satunya suara hangat. Itu kesenangan yang membawa informasi.

Kekurangannya:
- Keadaan kosong adalah paragraf muted di empat tempat: `app/page.tsx:31`, `checklist/page.tsx:66`, `rundown/page.tsx:53`, `anggaran/page.tsx:139`. Padahal keadaan kosong adalah momen "pertama kali" yang paling berkesan.
- Metafora Pasar Bunga hidup di warna, belum di salinan atau momen kecil. Menyelesaikan tugas tidak memberi umpan balik apa pun selain coretan pada judul setelah halaman diperbarui.
- Dasbor tidak menampilkan ember sama sekali; padahal di situlah delapan warna itu bisa berguna sekilas (lihat gap G5).

**Perbaikan paling material:** kartu keadaan kosong di `/app` (perubahan #3) sebagai pembawa kesenangan pertama; tanda centang yang langsung berubah saat tugas selesai (#4).

### Norman: kejelasan (3/5)

Fondasi baik: setiap kolom punya `Label`, galat memakai `role="alert"`, tab 44px dengan `aria-current`, keterlambatan dinyatakan dengan kata ("Terlambat ·") dan bukan warna saja, uang tabular rata.

Yang mengurangi:
- **Memetakan tindakan ke bentuk.** Resep `rounded-xl border bg-card shadow-card` dipakai untuk baris yang *dapat diklik* (`app/page.tsx:38`, `hover:bg-muted`) dan baris yang *statis* (dasbor, checklist, anggota). Bentuk yang sama menandakan dua hal.
- **Mengubah status tugas** butuh: gulir ke baris, buka select asli, pilih "Selesai", tekan "Simpan status" (`item-row.tsx:90-124`). Untuk tugas biner, itu empat langkah. `PRODUCT.md` menyebut "centang tugas" sebagai pekerjaan utama di HP.
- **Tidak ada umpan balik tersimpan** pada formulir status: select tetap menampilkan nilai baru sebelum dan sesudah simpan.
- **Pembuka "Tambah tugas"** (`add-item-form.tsx:23`) berupa teks polos dalam kartu, tanpa ikon atau panah.
- **Hanya ada `window.confirm`** untuk hapus (6 tempat). Berfungsi, tetapi tidak berwarna merek dan tidak bisa diurungkan setelahnya.

**Perbaikan paling material:** tombol centang satu ketukan di `ItemRow` (perubahan #4).

### Ketegangan dan resolusinya

**Rams vs Ingels: deret delapan titik di header auth.**
Rams: itu dekorasi dan melanggar Bucket Identity Rule ("warna ember menandai kategori anggaran dan tidak yang lain"). Ingels: itu satu-satunya sapaan ceria di ambang pintu dan murah (8 `span` dengan `aria-hidden`).
*Resolusi:* pertahankan, tetapi catat sebagai **satu pengecualian tertulis** di `DESIGN.md`: "strip delapan titik di header auth adalah tanda merek; ember tidak dipakai dekoratif di tempat lain." Kesenangan berikutnya harus *berfungsi*: batang alokasi ember di dasbor (gap G5) dan keadaan kosong ber-ikon, bukan titik tambahan.

**Ive vs Norman: kontrol status tugas.**
Ive: `<select>` asli di tiap baris terlihat tidak rapi dan panah aslinya berbeda per OS; kontrol kustom akan lebih halus. Norman: kontrol asli murah di jaringan 3G, dikenal pengguna lintas usia, dan tidak butuh JavaScript; yang salah bukan select-nya, melainkan status biner dipaksa lewat select dan tombol simpan.
*Resolusi:* keindahan lewat kegunaan. Pertahankan select asli (distyling `fieldClass`) hanya untuk empat status di panel rincian, dan jadikan "selesai" tombol bulat 24px (cincin `border-input`, terisi `primary` dengan ikon `Check`) di dalam area sentuh 44px, dibangun dari `Button variant="ghost" size="icon-lg"`. Tanpa komponen baru dan tanpa kontrol kustom yang berat.

**Hadid vs Rams (singkat).** Drama struktural di dasbor lebar (dua kolom di `lg`) cukup; permukaannya tetap tenang: tidak ada elemen dekoratif baru.

---

## 2. Usulan layout

Konvensi proyek yang dipakai (dari `DESIGN.md` dan kode): kolom `max-w-3xl` (768px), atau `max-w-5xl` (1024px) bila halaman memuat `data-wide`; gutter 16px (`px-4`); jarak antarbagian 32px (`gap-8`); di dalam bagian 8, 12, 16, 20px; breakpoint Tailwind bawaan (`sm` 640, `md` 768, `lg` 1024, `xl` 1280); target sentuh 44px. Kepadatan: **default**.

Semua string baru masuk `messages/id.json` (kunci disarankan di setiap bagian), sapaan "Anda".

### 2.1 Dasbor (`/app/w/[weddingId]/dasbor`)

**Pola:** kartu ringkasan di atas, lalu dua kolom kerja ("tugas" di kiri, "uang" di kanan) mulai `lg`; satu kolom di HP.
**Grid:** `data-wide` pada root halaman (lebar 1024px). Baris status `sm:grid-cols-2`; area kerja `lg:grid-cols-2` hanya bila `totals` ada (pemakai tanpa izin anggaran mendapat satu kolom penuh). Jarak 16px dalam grid, 32px antarbagian.
**Kepadatan:** default.

#### Peta zona

| # | Zona | Komponen / primitif | Catatan |
|---|---|---|---|
| Z1 | Judul | `h1` (Headline) nama wedding; catatan diarsipkan `text-sm text-muted-foreground` | Tetap seperti sekarang. |
| Z2a | Hitung mundur | `section` `bg-bloom text-bloom-foreground rounded-xl p-5`, numeral Display | Satu-satunya permukaan mawar. Tetap statis (bukan tautan) supaya tidak terbaca sebagai tombol. |
| Z2b | Progres checklist | `Card` (20px) dengan `h2` label, numeral Display, batang 8px `bg-primary` di atas `bg-muted`, teks "19 dari 50 tugas selesai", **tautan 44px "Buka checklist"** | Padding sama dengan Z2a (20px) sehingga garis dasar sejajar. |
| Z3 | **Fokus minggu ini** (kolom kiri) | `h2` (Title) + hitungan "2 terlambat" (teks `text-destructive` bila > 0); daftar baris `Link` (min-h-11): judul, tenggat (tanda "Terlambat ·" + warna), ikon `ChevronRight`; tautan "Buka checklist" di bawah | Dinaikkan dari blok keempat ke blok ketiga. Baris menuju `/app/w/{id}/checklist`. |
| Z4 | Anggaran (kolom kanan, atas) | `Card` dengan `h2`; **angka utama** "Sisa anggaran" (`text-lg font-semibold tabular-nums`) bila total diisi dan tidak melebihi, batang 8px `Terikat / Total` (`bg-primary`, `bg-destructive` bila melebihi); tiga angka sekunder `text-sm`; `Alert variant="destructive"` berikon `TriangleAlert` untuk "melebihi"; tautan "Buka anggaran" | Menggantikan lima angka sama berat. Bar meniru batang checklist (satu pola "progres"). |
| Z5 | Pembayaran terdekat (kolom kanan, bawah) | `h2`; baris bertitik ember (`data-bucket`, titik `bg-bucket`) berisi label, nominal tabular rata kanan, jatuh tempo; tautan "Semua pembayaran" ke `/anggaran/pembayaran` | Hanya titik ember, tetap sesuai Bucket Identity Rule untuk penanda kategori. |

#### Perilaku responsif

| Breakpoint | Perubahan layout |
|---|---|
| **390px** | Satu kolom. Urutan DOM: Z1, Z2a, Z2b, Z3, Z4, Z5. Jarak Z2a ke Z2b 16px, antarbagian lain 32px. Baris fokus: judul membungkus, tenggat di baris bawah, panah di kanan; seluruh baris min-h-11. Angka anggaran: tiga angka sekunder satu baris masing-masing (`flex justify-between`), meniru `anggaran/page.tsx:71`, agar nominal tidak terpotong. Perkiraan: judul fokus muncul sekitar y=566, baris pertama sekitar y=610, jadi terlihat di layar pertama (844px). Sekarang sekitar y=1300. |
| **640 sampai 1023px** | Z2a dan Z2b berdampingan (`sm:grid-cols-2`); Z3 sampai Z5 tetap satu kolom lebar 768px. |
| **1280px** | `data-wide`: kolom 1024px (konten 992px). Z2a dan Z2b dua kolom ~488px. Di bawahnya `lg:grid-cols-2`: kiri Z3, kanan Z4 lalu Z5. Tidak ada kolom kosong 40% seperti sekarang. Bila pemakai tanpa izin anggaran: Z3 satu kolom (`max-w-3xl`). |

#### Temuan heuristik

Ditemukan: 2 P1, 4 P2, 1 P3.

| Heuristik | Temuan | Keparahan | Penyesuaian |
|---|---|---|---|
| Kecocokan dengan dunia nyata / tujuan produk (#2) | Jawaban "apa yang harus saya kerjakan minggu ini" ada di blok keempat. | **P1** | Naikkan Z3 tepat di bawah baris status. |
| Konsistensi dan standar (#4), hukum Jakob | Baris fokus dan pembayaran memakai resep kartu yang sama dengan baris tautan di `/app`, tetapi bukan tautan. | **P1** | Jadikan `Link` dengan `ChevronRight`; daftar statis tidak memakai chevron. |
| Visibilitas status (#1) | Peringatan melebihi anggaran adalah teks merah 14px tanpa ikon, setara bobot teks netral. Prinsip produk 2: uang terbaca tanpa ragu. | P2 | `Alert variant="destructive"` dengan `TriangleAlert`. Warna tetap dipasangkan dengan kata. |
| Hukum Hick dan Miller | Lima angka sejajar. | P2 | Satu angka utama (Sisa) plus batang; sisanya sekunder. |
| Fleksibilitas (#7) | Kartu progres tidak mengarah ke mana pun. | P2 | Tautan "Buka checklist" 44px. |
| Bantuan memulihkan (#9) | "Tanggal belum ditentukan" dan "Total anggaran belum diisi" tanpa tindakan. Saya tidak menemukan aksi pembaruan wedding di `src` (grep), jadi **tidak** mengusulkan tautan. | P2 | Gap G8 (produk, bukan DS). |
| Estetika (#8) | Padding 16px vs 20px dalam satu baris. | P3 | Pakai `Card`. |

#### Salinan (kunci di `messages/id.json`)

| Kunci | Teks |
|---|---|
| `dashboard.focus.overdueCount` | `{count} terlambat` |
| `dashboard.focus.all` | `Buka checklist` |
| `dashboard.focus.empty` (ubah) | `Tidak ada tugas yang jatuh tempo dalam 7 hari ke depan.` |
| `dashboard.checklist.open` | `Buka checklist` |
| `dashboard.payments.all` | `Semua pembayaran` |
| `dashboard.budget.committedBar` | `{percent}% anggaran sudah terikat` (teks pembaca layar untuk batang) |

Kunci yang sudah ada tetap: `budget.remaining`, `budget.over`, `budget.planOver`, `budget.open`.

---

### 2.2 Checklist (`/app/w/[weddingId]/checklist`)

**Pola:** daftar bertahap (list per tahap) dengan pengungkapan bertahap per baris. Satu `Card` per tahap, baris dipisah garis tipis, bukan satu kartu per tugas.
**Grid:** satu kolom `max-w-3xl` (768px). Daftar bacaan butuh ukuran baris yang nyaman; tidak diperlebar. Jarak 32px antartahap, baris dipisah `divide-y` (garis `hairline`) seperti daftar item di `anggaran/page.tsx:170`.
**Kepadatan:** default; satu baris tugas tertutup sekitar 64px.

#### Peta zona

| # | Zona | Komponen / primitif | Catatan |
|---|---|---|---|
| Z1 | Judul | `h1` + `lead` | Tetap. |
| Z2 | Ringkasan keseluruhan | `Card` kecil: "19 dari 50 tugas selesai", batang 8px `bg-primary`, "2 terlambat" (`text-destructive`, hanya bila > 0) | Memakai `checklistProgress()` yang sudah ada di `features/dashboard/summary.ts`. Menjawab "sejauh mana saya" tanpa menggulir 8 tahap. |
| Z3 | Catatan draf | `Alert` (varian default, mist-green) dengan `role="note"` | Sekarang kartu putih biasa (`page.tsx:59`); `Alert` sudah ada dan membedakan pemberitahuan dari konten. |
| Z4 | Tambah tugas | `<details>` dengan `summaryClass`; ikon `Plus` di awal summary; formulir `ItemFields` di dalam | Penanda tindakan jelas. Bila daftar kosong, `open`. |
| Z5 | Bagian tahap | `section` dalam `Card`; baris header: `h2` (Title), "3 dari 8 selesai", batang 8px tipis; **tahap yang sudah selesai semua dirender tertutup** (`<details>` dengan "Selesai" dan ikon `Check`) | Tahap saat ini terbuka; tahap lampau yang selesai tidak memanjangkan halaman. |
| Z5-baris | Baris tugas | Kiri: tombol centang 44px (`Button variant="ghost" size="icon-lg"` berisi lingkaran 24px). Tengah: `<summary>` berisi judul (`font-medium`, coret + `text-muted-foreground` bila selesai), meta `text-sm text-muted-foreground`: tenggat ("Terlambat ·" + `text-destructive`), penanggung jawab, jumlah lampiran. Kanan: `ChevronRight` (berputar saat terbuka). Penanda: "Tugas Anda" (tag terisi `bg-secondary text-secondary-foreground`) dan "Draf" (tag garis `border`) | Dua tag, dua makna: terisi = milik Anda; bergaris = belum direviu. |
| Z5-panel | Rincian tugas | Dalam `<details>` baris: select status (4 nilai, `fieldClass`), catatan, tombol "Simpan status" (`Button variant="outline"`), daftar dan unggah lampiran, "Ubah" (`ItemFields`), "Hapus" (`Button variant="destructive"`) | Semua kontrol yang sekarang selalu tampil pindah ke sini. |
| Z6 | Keadaan kosong | `Card`: `h2` "Belum ada tugas", satu kalimat, `Button` "Tambah tugas" (hanya bila `editable`) | Pemakai hanya-lihat tetap mendapat `checklist.empty`. |

#### Perilaku responsif

| Breakpoint | Perubahan layout |
|---|---|
| **390px** | Baris: `[centang 44px] [judul + meta, membungkus] [chevron 44px]`. Meta turun ke baris bawah judul dan membungkus. Panel rincian penuh lebar; `ItemFields` satu kolom (sudah `sm:grid-cols-2`). Tombol utama panel `w-full`. Tombol centang tetap terjangkau ibu jari di tepi kiri. Satu `Card` per tahap, bukan 50 kartu berbayangan (perkiraan beban lukis lebih ringan di HP murah, belum diukur). |
| **1280px** | Tetap satu kolom 768px di tengah, ukuran baris bacaan terjaga. Panel rincian `sm:grid-cols-2`. *Opsional V2:* `data-wide` dan indeks tahap lengket di kiri (delapan tautan jangkar dengan "selesai/total"); tidak termasuk 8 perubahan di bawah. |

#### Temuan heuristik

Ditemukan: 2 P1, 3 P2, 1 P3.

| Heuristik | Temuan | Keparahan | Penyesuaian |
|---|---|---|---|
| Fleksibilitas dan efisiensi (#7), hukum Fitts | Menyelesaikan satu tugas butuh empat langkah (gulir, buka select, pilih, "Simpan status"); `PRODUCT.md` menyebut "centang tugas" sebagai pekerjaan HP utama. | **P1** | Tombol centang satu ketukan, area 44px. |
| Estetika dan minimalis (#8) | Lima kelompok kontrol per tugas, selalu tampil (`item-row.tsx:82-153` plus `attachment-list.tsx:209-239`). | **P1** | Pindahkan ke `<details>` rincian; tampilkan hitungan lampiran di meta. |
| Visibilitas status (#1) | Setelah "Simpan status", tidak ada penanda tersimpan; select tampak sama. | P2 | Centang memberi umpan balik langsung (coret). Di panel: `aria-live="polite"` "Tersimpan." |
| Pengenalan daripada ingatan (#6) | Halaman tidak menyebut wedding mana (anggota page menaruh nama wedding sebagai eyebrow). | P2 | Eyebrow `context.displayName`, `text-sm text-muted-foreground`. |
| Hukum Miller | 8 tahap panjang terbuka semua. | P2 | Tahap selesai tertutup; Z2 memberi gambaran total. |
| Kontrol dan kebebasan (#3) | Hapus memakai `window.confirm` tanpa urungkan. | P3 | Gap G4; tidak diubah sekarang. |

**Peringatan implementasi.** `setChecklistStatus` (`checklist/actions.ts:117-152`) menulis `status` **dan** `notes`. Formulir centang wajib menyertakan `<input type="hidden" name="notes" value={item.notes}>`; tanpa itu mengetuk centang menghapus catatan tugas.

#### Salinan

| Kunci | Teks |
|---|---|
| `checklist.markDone` | `Tandai selesai: {title}` |
| `checklist.markTodo` | `Tandai belum selesai: {title}` |
| `checklist.details` | `Rincian` |
| `checklist.attachmentCount` | `{count} lampiran` |
| `checklist.progress` | `{done} dari {total} tugas selesai` |
| `checklist.overdueCount` | `{count} terlambat` |
| `checklist.stageDone` | `Selesai` |
| `checklist.saved` | `Tersimpan.` |
| `checklist.emptyTitle` | `Belum ada tugas` |
| `checklist.emptyLead` | `Tambahkan tugas pertama Anda, misalnya "Survei gedung".` |

---

### 2.3 Daftar wedding (`/app`), termasuk keadaan kosong

**Pola:** daftar tunggal (satu kolom) dengan kartu tautan; keadaan kosong berupa satu kartu ajakan.
**Grid:** `max-w-3xl` (768px), 16px gutter. Tidak diperlebar: daftar pendek, bukan data padat.
**Kepadatan:** nyaman (sedikit item, target sentuh besar).

#### Peta zona: keadaan kosong

| # | Zona | Komponen / primitif | Catatan |
|---|---|---|---|
| Z1 | Judul | `h1` "Wedding Anda" saja | Tombol "Buat wedding" **tidak** ditaruh di header saat kosong, supaya hanya ada satu tombol utama di layar. |
| Z2 | Kartu ajakan | `Card`: ubin ikon 48px `bg-secondary text-secondary-foreground rounded-xl` berisi `Flower2`; `h2` (Title) judul; deskripsi `text-muted-foreground`; `Button` default `h-11` "Buat wedding" | Ikon bunga membawa metafora Pasar Bunga tanpa memakai warna ember di luar maknanya. Tombol ini satu-satunya aksi terisi di layar. |
| Z3 | Jalur undangan | Paragraf `text-sm text-muted-foreground` di bawah kartu | Jalur kedua (diundang) sekarang terkubur di kalimat panjang; dipisah agar terbaca. |

#### Peta zona: berisi

| # | Zona | Komponen / primitif | Catatan |
|---|---|---|---|
| Z1 | Header | `h1` + `Button variant="outline"` h-11 "Buat wedding" (rata kanan, membungkus di HP) | Menurunkan tombol ke outline: aksi utama layar ini adalah *membuka* wedding. |
| Z2 | Wedding aktif | `ul` `gap-3`; tiap `li > Link` berbentuk kartu: nama (`font-heading text-base font-medium`), meta (tanggal panjang, peran), `ChevronRight` di kanan | Chevron = berpindah halaman (selaras dengan baris dasbor yang baru). |
| Z3 | Diarsipkan | `h2` "Diarsipkan" muted dan baris yang sama dengan tag "Diarsipkan" | Dipisah dari aktif; urutan sekarang bercampur menurut waktu dibuat. Tanpa opacity (menjaga kontras). |
| Z4 (opsional) | Hari tersisa | Kanan kartu: "112 hari lagi" tabular (bukan mawar) | Butuh `timezone` di `listMyWeddings` (`weddings/queries.ts:17`); tidak dihitung sebagai perubahan kecil. |

#### Perilaku responsif

| Breakpoint | Perubahan layout |
|---|---|
| **390px** | Satu kolom. Kosong: kartu penuh lebar, padding 20px, tombol `w-full`; ubin ikon di atas judul, rata kiri. Berisi: header membungkus (judul di atas, tombol di bawah, `flex-wrap` sudah ada); kartu penuh lebar, target seluruh kartu 64px atau lebih. |
| **1280px** | Kolom 768px di tengah. Kosong: kartu `max-w-xl` rata kiri, tombol `sm:w-auto`; tidak ada ilustrasi besar. Berisi: tombol outline sejajar judul di kanan; kartu penuh kolom. |

#### Temuan heuristik

Ditemukan: 1 P1, 3 P2, 1 P3.

| Heuristik | Temuan | Keparahan | Penyesuaian |
|---|---|---|---|
| Bantuan (#10), ambang pertama (Hadid) | Layar pertama setelah daftar adalah satu kalimat abu-abu; aksi utama ada di pojok kanan atas, jauh dari kalimat yang menyuruhnya. | **P1** | Kartu ajakan dengan tombol di dalamnya. |
| Konsistensi (#4), satu aksi utama per layar | Saat berisi, "Buat wedding" tampil sebagai tombol utama terisi padahal jarang dipakai ulang; aksi utama layar ini adalah membuka wedding. | P2 | Outline saat berisi, default saat kosong. |
| Pengenalan (#6) | Dua wedding bernama mirip hanya dibedakan tanggal dan peran; tidak ada kemajuan. | P2 | Opsional Z4. |
| Konsistensi bentuk (Norman) | Kartu tautan tanpa petunjuk kecuali `hover:bg-muted`, yang tidak ada di layar sentuh. | P2 | `ChevronRight`. |
| Estetika (#8) | Wedding diarsipkan tercampur dengan aktif. | P3 | Dua kelompok. |

**Opsi keputusan produk (tidak dalam 8 perubahan).** Pemakai dengan tepat satu wedding aktif melewati daftar ini setiap kali masuk. Mengalihkan langsung ke dasbor akan mempercepat, tetapi mengubah perilaku dan membuat logo "Mireva" (yang kini ke `/app`) tidak lagi menuju daftar. Butuh keputusan pemilik produk.

#### Salinan

| Kunci | Teks |
|---|---|
| `weddings.list.emptyTitle` | `Mulai dari wedding pertama Anda` |
| `weddings.list.emptyLead` | `Jawab beberapa pertanyaan. Kami susun checklist, rundown awal, dan alokasi anggaran. Semuanya bisa diubah nanti.` |
| `weddings.list.emptyInvite` | `Diundang pasangan atau panitia? Buka link undangan yang Anda terima, lalu masuk dengan email yang diundang.` |
| `weddings.list.sectionActive` | `Aktif` |
| `weddings.list.sectionArchived` | `Diarsipkan` |
| `weddings.list.empty` | hapus setelah dipakai ulang oleh tiga kunci di atas |

---

## 3. Delapan perubahan kecil, berurutan

Urutan = dampak dibagi usaha. S = kurang dari 30 menit, M = sekitar 1 sampai 2 jam. Sebelum menyentuh kode, baca panduan di `node_modules/next/dist/docs/` sesuai `AGENTS.md`; usulan di bawah hanya memakai React, Tailwind, `next/link`, dan komponen yang sudah ada, tanpa API Next baru. Setelah setiap perubahan jalankan `pnpm typecheck`, `pnpm lint`, `pnpm test`.

| # | Berkas | Perubahan | Usaha | Menutup |
|---|---|---|---|---|
| 1 | `src/app/app/w/[weddingId]/layout.tsx` | Hapus baris `{ href: "/app", label: t("weddings") }` (baris 16). Hapus kunci `nav.weddings` di `messages/id.json` (satu-satunya pemakai, hasil grep). Logo Mireva sudah menaut ke `/app`. | S | Tab ganda aktif, `aria-current` ganda, `scrollIntoView` ke tab salah (P1) |
| 2 | `src/app/app/w/[weddingId]/dasbor/page.tsx` | Pindahkan `<section aria-labelledby="focus">` (baris 206-232) tepat setelah grid hitung mundur/progres (setelah baris 118). Bungkus tiap `<li>` menjadi `<Link href={`/app/w/${weddingId}/checklist`}>` dengan `min-h-11` dan `ChevronRight`. Tambah tautan "Buka checklist" di kartu progres. Tambah kunci `dashboard.focus.all`, `dashboard.checklist.open`. | S | Urutan dasbor, jalan buntu (P1) |
| 3 | `src/app/app/page.tsx` + `messages/id.json` | Ganti `<p>` di baris 31 dengan `Card` berisi ubin `Flower2`, `h2`, deskripsi, dan `Button` (lewat `buttonVariants`/`Link`). Sembunyikan tombol header bila `weddings.length === 0`; bila ada isi, `buttonVariants({ variant: "outline", className: "h-11" })`. Tambah `ChevronRight` di baris. Kunci: `emptyTitle`, `emptyLead`, `emptyInvite`. | S | Ambang pertama (P1) |
| 4 | `src/features/checklist/item-row.tsx` + `messages/id.json` | Di dalam `canSetStatus`, tambah formulir sebelum blok judul: `<form action={statusAction}>` dengan `<input type="hidden" name="status" value={item.status === "done" ? "todo" : "done"}>` **dan** `<input type="hidden" name="notes" value={item.notes}>`, plus `<Button type="submit" variant="ghost" size="icon-lg" aria-label={t(item.status === "done" ? "markTodo" : "markDone", { title: item.title })} disabled={savingStatus}>` berisi lingkaran 24px `border-2 border-input`, terisi `bg-primary border-primary text-primary-foreground` dengan `Check` (lucide, `size-4`) bila `done`. Ini pemakaian lucide pertama di aplikasi. | M | Empat langkah jadi satu (P1) |
| 5 | `src/features/checklist/item-row.tsx`, `src/app/app/w/[weddingId]/checklist/page.tsx` | (a) Bungkus lampiran, formulir status, dan "Ubah" (baris 82-153) dalam satu `<details>` dengan `<summary className={summaryClass}>` (impor dari `form-styles.ts`) berisi judul dan meta; buka otomatis bila `error`. Tampilkan `attachments.length` di meta. (b) Di `page.tsx`, render tahap dengan `group.done === group.total` sebagai `<details>` tertutup, selainnya terbuka. (c) Gabungkan baris-baris satu tahap dalam satu `Card` dengan `divide-y`, ganti `li` bergaya kartu (`item-row.tsx:57`) menjadi `li` polos. Kunci: `details`, `attachmentCount`, `stageDone`. | M | Lima kontrol per tugas, panjang halaman (P1) |
| 6 | `src/app/app/w/[weddingId]/dasbor/page.tsx` | Kartu anggaran (baris 120-166): jadikan `Card`; buat "Sisa anggaran" angka utama (`text-lg font-semibold tabular-nums`) dengan batang 8px `Terikat / Total` (`bg-primary`, `bg-destructive` bila `totals.over`) seperti `anggaran/page.tsx:47-56`; angka lain `text-sm`; ganti `<p role="alert" className="text-sm font-medium text-destructive">` (baris 150, 155) menjadi `<Alert variant="destructive"><TriangleAlert /><AlertDescription>…</AlertDescription></Alert>`. Ubah juga kartu progres dan baris pembayaran ke `Card` (20px). | M | Hierarki uang, padding 16 vs 20 (P2) |
| 7 | `src/app/app/w/[weddingId]/dasbor/page.tsx`, `DESIGN.md`, `.impeccable/design.json` | Tambah `data-wide` pada `<div>` root (baris 57). Bungkus Fokus dan blok uang dalam `<div className="grid items-start gap-8 lg:grid-cols-2">` bila `totals` ada. Catat di bagian Layout `DESIGN.md` bahwa dasbor memakai `data-wide` seperti anggaran. | S | 40% lebar kosong di 1280px |
| 8 | `DESIGN.md`, `.impeccable/design.json` | Sinkronkan dokumen dengan token: `field-edge` menjadi `oklch(0.6 0.04 150)` (sama dengan `--input`, `globals.css:125`, 3,84:1) dan ubah "kontrol 40px" menjadi 44px (kode memakai `h-11` 86 kali). Tambah pengecualian pada Bucket Identity Rule: "strip delapan titik di header auth adalah tanda merek." Catat bahwa `Card` adalah resep permukaan standar. Hanya dokumen; tidak ada perubahan kode. | S | Dokumen usang, ketegangan Rams vs Ingels |

Tidak masuk daftar (urutan 9 dan seterusnya): ganti 12 paragraf `text-sm text-destructive` di checklist, rundown, lampiran, dan anggaran dengan `Alert`; migrasikan 13 berkas dari resep kartu tulis-tangan ke `Card`; gunakan `summaryClass` di rundown; padatkan `Input` ke `h-11` sebagai bawaan.

## 4. Gap notes (belum dikirim)

Ini kekurangan komponen yang saya temukan. Tidak ada yang disubmit; masing-masing butuh persetujuan eksplisit Anda sebelum diteruskan ke `/ds-make`. Setiap usulan di atas memakai solusi sementara tanpa menimpa atau melepas komponen.

| # | Kebutuhan | Dampak | Solusi sementara (nol penimpaan) |
|---|---|---|---|
| G1 | Batang progres 8px (ditulis tangan di dasbor `:102-111` dan anggaran `:47-56`, akan bertambah di checklist) | Duplikasi 3 kali | Tiga kelas yang sama (`h-2 overflow-hidden rounded-full bg-muted` dan isi `bg-primary`/`bg-bucket`). |
| G2 | Pola keadaan kosong | 4 layar | Komposisi `Card` + `Button`. |
| G3 | Tag/Badge | Checklist ("Tugas Anda", "Draf", "Diarsipkan") | Utilitas yang sudah dipakai `item-row.tsx:73`. |
| G4 | Dialog konfirmasi hapus | 6 tempat | `window.confirm` (tetap). |
| G5 | Batang alokasi ember bertumpuk di dasbor (fungsi: ke mana uang; kesenangan: delapan ember tampil di beranda) | Dasbor | Tidak ada; tunda. Ini hasil resolusi Rams vs Ingels. |
| G6 | Tombol centang / checkbox | Checklist, mungkin pembayaran | `Button variant="ghost" size="icon-lg"` berisi lingkaran bertoken (perubahan #4). |
| G7 | Chip filter ("Semua / Tugas saya / Terlambat") di checklist | Checklist, V2 | Tautan `buttonVariants` dengan parameter query yang dirender server. |
| G8 | Bukan DS: tidak ada UI mengubah tanggal atau total anggaran setelah onboarding (grep tidak menemukan aksi pembaruan wedding) | Dasbor, hitung mundur "belum ditentukan" | Tidak ada tautan; butuh keputusan produk. |

## 5. Yang belum diperiksa

- Tidak ada pengujian nyata di browser atau perangkat: tab ganda aktif, perilaku `scrollIntoView`, dan semua tinggi piksel perlu dikonfirmasi.
- Halaman `rundown`, `anggaran/pembayaran`, `anggota`, `gabung`, dan `baru` hanya dibaca sekilas untuk bukti konsistensi, tidak dikritik penuh.
- Tidak memeriksa Figma, aksesibilitas pembaca layar langsung, atau kinerja di jaringan 3G.
- Usulan salinan belum ditinjau penutur asli; sesuaikan dengan suara produk.
