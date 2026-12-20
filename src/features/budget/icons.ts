/**
 * Ikon kategori anggaran. Kunci ikon disimpan di `budget_categories.icon`
 * (database hanya menjaga bentuknya). Daftar yang sah dijaga di sini, jadi
 * menambah ikon tidak butuh migrasi. Gambarnya ada di `category-icon.tsx`.
 */

export const ICON_GROUPS = [
  { key: "tempat", icons: ["gedung", "ibadah", "tenda", "kursi", "lampu-meja"] },
  { key: "makanan", icons: ["katering", "kue", "minuman", "tumpeng", "eskrim"] },
  { key: "busana", icons: ["gaun", "perhiasan", "mahkota", "rias", "kuas", "gunting"] },
  { key: "dekor", icons: ["bunga", "daun", "lampu"] },
  { key: "media", icons: ["kamera", "video", "musik", "mikrofon", "gitar"] },
  { key: "hantaran", icons: ["surat", "hadiah", "paket", "hati", "salaman", "buku"] },
  { key: "perjalanan", icons: ["mobil", "bus", "pesawat", "hotel", "kasur", "koper"] },
  {
    key: "lainnya",
    icons: ["dompet", "celengan", "uang", "dokumen", "daftar", "tamu", "payung", "jejak", "pantai"],
  },
] as const;

export const ICON_KEYS: readonly string[] = ICON_GROUPS.flatMap((group) => [...group.icons]);

export const DEFAULT_ICON = "dompet";

/** Ikon bawaan kategori dari template wedding (`budget_categories.template_key`). */
export const TEMPLATE_ICON: Readonly<Record<string, string>> = {
  catering: "katering",
  venue: "gedung",
  decoration: "bunga",
  documentation: "kamera",
  attire: "gaun",
  seserahan: "paket",
  invitation: "surat",
  entertainment: "musik",
  transport: "mobil",
  admin: "dokumen",
  reserve: "celengan",
};

export function isIconKey(value: string): boolean {
  return ICON_KEYS.includes(value);
}

/** Pilihan pengguna, lalu ikon template, lalu ikon bawaan. Kunci usang diabaikan. */
export function resolveCategoryIcon(category: {
  icon?: string | null;
  templateKey?: string | null;
}): string {
  if (category.icon && isIconKey(category.icon)) return category.icon;
  const fromTemplate = category.templateKey ? TEMPLATE_ICON[category.templateKey] : undefined;
  return fromTemplate ?? DEFAULT_ICON;
}
