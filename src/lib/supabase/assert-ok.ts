/**
 * Hasil baca yang galat tidak boleh tampak seperti data kosong atau Rp0. Memanggil ini sebelum
 * memakai `data` menghentikan render dengan galat (ditangkap error boundary) dan mencatat sebabnya
 * di log server tanpa membocorkannya ke layar.
 */
export function assertOk<R extends { error: { message?: string } | null }>(
  result: R,
  what: string,
): R {
  if (result.error) {
    console.error(`[baca-gagal] ${what}: ${result.error.message ?? "galat tak dikenal"}`);
    throw new Error(`Gagal memuat ${what}`);
  }
  return result;
}
