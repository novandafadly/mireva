/**
 * Kategori siap pakai untuk "Tambah budget". Usulan item hanya nama: nominalnya
 * diisi pengguna, jadi item masuk dengan estimasi Rp0.
 */

export type CategoryPreset = {
  key: string;
  name: string;
  icon: string;
  items: readonly string[];
};

export const CATEGORY_PRESETS: readonly CategoryPreset[] = [
  {
    key: "venue",
    name: "Venue",
    icon: "gedung",
    items: ["Sewa gedung", "Sewa tenda", "Kursi dan meja", "Genset", "Kebersihan"],
  },
  {
    key: "catering",
    name: "Konsumsi",
    icon: "katering",
    items: ["Prasmanan", "Gubukan", "Konsumsi panitia", "Minuman", "Nasi tumpeng"],
  },
  {
    key: "attire",
    name: "Busana",
    icon: "gaun",
    items: ["Gaun atau kebaya", "Beskap atau jas", "Sepatu pengantin", "Kerudung pengantin"],
  },
  {
    key: "makeup",
    name: "Rias (MUA)",
    icon: "rias",
    items: ["Rias pengantin", "Rias keluarga", "Uji rias", "Perawatan", "Henna dan kuku"],
  },
  {
    key: "decoration",
    name: "Dekor",
    icon: "bunga",
    items: ["Pelaminan", "Bunga meja", "Bunga tangan", "Pencahayaan", "Gapura janur"],
  },
  {
    key: "documentation",
    name: "Dokumentasi",
    icon: "kamera",
    items: ["Fotografer", "Videografer", "Drone", "Foto prewedding", "Album cetak"],
  },
  {
    key: "invitation",
    name: "Undangan",
    icon: "surat",
    items: ["Undangan cetak", "Undangan digital", "Buku tamu", "Ongkos kirim"],
  },
  {
    key: "souvenir",
    name: "Suvenir",
    icon: "hadiah",
    items: ["Suvenir tamu", "Suvenir VIP", "Kemasan"],
  },
  {
    key: "ring",
    name: "Mahar dan cincin",
    icon: "perhiasan",
    items: ["Cincin nikah", "Mahar", "Perhiasan", "Jam tangan"],
  },
  {
    key: "hantaran",
    name: "Hantaran",
    icon: "paket",
    items: ["Seserahan", "Parsel hantaran", "Tas", "Parfum"],
  },
  {
    key: "entertainment",
    name: "Hiburan",
    icon: "musik",
    items: ["Band atau akustik", "Sound system", "MC", "Organ tunggal"],
  },
  {
    key: "ceremony",
    name: "Akad dan KUA",
    icon: "dokumen",
    items: ["Biaya KUA", "Penghulu", "Tempat ibadah", "Bimbingan pranikah"],
  },
  {
    key: "adat",
    name: "Adat",
    icon: "buku",
    items: ["Siraman", "Pengajian", "Midodareni", "Perlengkapan adat"],
  },
  {
    key: "cake",
    name: "Kue pengantin",
    icon: "kue",
    items: ["Kue pengantin", "Kue hantaran", "Es krim"],
  },
  {
    key: "uniform",
    name: "Seragam",
    icon: "gunting",
    items: ["Seragam keluarga", "Seragam panitia", "Kain seragam"],
  },
  {
    key: "transport",
    name: "Transport",
    icon: "mobil",
    items: ["Mobil pengantin", "Bus keluarga", "Parkir"],
  },
  {
    key: "lodging",
    name: "Penginapan",
    icon: "kasur",
    items: ["Kamar pengantin", "Kamar keluarga"],
  },
  {
    key: "organizer",
    name: "Wedding organizer",
    icon: "daftar",
    items: ["Jasa WO", "Petugas lapangan"],
  },
  {
    key: "honeymoon",
    name: "Bulan madu",
    icon: "pesawat",
    items: ["Tiket", "Hotel", "Uang saku"],
  },
  {
    key: "other",
    name: "Lain-lain",
    icon: "celengan",
    items: ["Dana darurat", "Tip vendor", "Obat-obatan", "Payung"],
  },
];

/** Preset yang namanya belum dipakai kategori mana pun (tanpa peduli huruf besar). */
export function availablePresets(existingNames: readonly string[]): CategoryPreset[] {
  const taken = new Set(existingNames.map((name) => name.trim().toLowerCase()));
  return CATEGORY_PRESETS.filter((preset) => !taken.has(preset.name.toLowerCase()));
}
