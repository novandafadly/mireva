const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F\u2028\u2029]/g;
const URL_LIKE = /\b(?:https?:\/\/|www\.)\S*/gi;

/**
 * Membersihkan teks bebas (nama pengundang, nama wedding) sebelum masuk badan atau subjek email:
 * tanpa baris baru atau karakter kontrol, tanpa URL, spasi dirapikan, dan dipendekkan.
 * Mencegah tautan sisipan di email resmi dan injeksi header lewat subjek.
 */
export function sanitizeEmailLabel(value: string, maxLength = 60): string {
  const cleaned = value
    .replace(CONTROL_CHARS, " ")
    .replace(URL_LIKE, " ")
    .replace(/\s+/g, " ")
    .trim();
  const chars = [...cleaned];
  if (chars.length <= maxLength) return cleaned;
  return `${chars
    .slice(0, maxLength - 1)
    .join("")
    .trimEnd()}…`;
}
