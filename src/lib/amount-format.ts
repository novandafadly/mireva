import { parseRupiah } from "@/lib/money";

/**
 * Menata isian nominal saat diketik dengan titik ribuan ("1500000" menjadi "1.500.000").
 * Hanya menata isian yang jelas angka; isian lain (huruf, desimal koma, dan sebagainya) dibiarkan
 * apa adanya agar validasi server yang menolaknya, bukan dihapus diam-diam di layar.
 * Nilai yang terbaca server (`parseRupiah`) selalu sama dengan sebelum ditata.
 */
export function formatAmountTyping(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed === "") return "";
  const withoutPrefix = trimmed.replace(/^rp\.?\s*/i, "");
  if (!/^[\d.]+$/.test(withoutPrefix)) return raw;
  const digits = withoutPrefix.replaceAll(".", "");
  if (digits === "") return "";
  const normalized = digits.replace(/^0+(?=\d)/, "");
  return normalized.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Posisi kursor setelah penataan: jumlah angka di kiri kursor dipertahankan. */
export function caretAfterFormat(before: string, caret: number, after: string): number {
  const digitsLeft = before.slice(0, caret).replace(/\D/g, "").length;
  if (digitsLeft === 0) return 0;
  let seen = 0;
  for (let i = 0; i < after.length; i += 1) {
    if (/\d/.test(after[i]!)) seen += 1;
    if (seen === digitsLeft) return i + 1;
  }
  return after.length;
}

/** Nilai yang dikirim ke server tidak berubah oleh penataan. */
export function sameAmount(before: string, after: string): boolean {
  return parseRupiah(before) === parseRupiah(after);
}
