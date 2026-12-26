/**
 * Menentukan versi undangan yang dikenal editor setelah simpan tema.
 * Versi maju hanya bila simpan tema berurutan langsung dari versi yang sedang dilihat. Bila ada
 * simpanan lain di antaranya (previous berbeda), versi lama dipertahankan supaya simpan isi
 * berikutnya tetap ditolak dan simpanan orang lain tidak tertimpa.
 */
export function nextKnownVersion(
  known: string | null,
  result: { updatedAt?: string; previousUpdatedAt?: string },
): string | null {
  if (!result.updatedAt) return known;
  if (known === null || result.previousUpdatedAt === known) return result.updatedAt;
  return known;
}
