/**
 * Warna penanda kategori (titik dan segmen bar). Dipakai berurutan menurut
 * urutan kategori, bukan disimpan di database. Teks di atas kuning dan oranye
 * memakai tinta gelap agar kontrasnya cukup.
 */
export const CATEGORY_COLORS = [
  { bg: "bg-cat-1", fg: "text-white" },
  { bg: "bg-cat-2", fg: "text-white" },
  { bg: "bg-cat-3", fg: "text-foreground" },
  { bg: "bg-cat-4", fg: "text-white" },
  { bg: "bg-cat-5", fg: "text-foreground" },
  { bg: "bg-cat-6", fg: "text-white" },
] as const;

export function categoryColor(index: number) {
  return CATEGORY_COLORS[index % CATEGORY_COLORS.length]!;
}

/** Nominal ringkas untuk label segmen: 120 jt, 48,3 jt. */
export function compactRupiah(amount: number): string {
  const million = amount / 1_000_000;
  const text = Number.isInteger(million) ? String(million) : million.toFixed(1).replace(".", ",");
  return `${text} jt`;
}
