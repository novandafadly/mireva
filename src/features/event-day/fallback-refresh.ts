export const FALLBACK_REFRESH_MS = 20_000;

/**
 * Cadangan saat Realtime tidak tersambung: muat ulang data berkala supaya dasbor Hari-H tidak
 * membeku di angka lama. Mengembalikan fungsi untuk menghentikannya.
 */
export function startFallbackRefresh(refresh: () => void, intervalMs = FALLBACK_REFRESH_MS) {
  const id = setInterval(refresh, intervalMs);
  return () => clearInterval(id);
}
