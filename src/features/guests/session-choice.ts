/**
 * Pilihan sesi saat menambah atau mengimpor tamu. Dengan lebih dari satu sesi, pemilik harus
 * memilih sendiri: mencentang semuanya diam-diam membuat tamu melihat jadwal yang bukan miliknya.
 */

/** Centang awal: kosong bila sesinya lebih dari satu, otomatis terpilih bila hanya ada satu. */
export function initialSessionSelection(sessionIds: readonly string[]): Set<string> {
  return sessionIds.length > 1 ? new Set() : new Set(sessionIds);
}

/** True bila pilihan wajib diisi tetapi masih kosong. */
export function needsSessionChoice(totalSessions: number, chosenCount: number): boolean {
  return totalSessions > 1 && chosenCount === 0;
}

/**
 * Perubahan sesi saat tamu diedit. Hanya sesi yang ikut tampil di formulir (`loaded`) yang boleh
 * dilepas: sesi lain yang tidak termuat tetap menempel pada tamu. Tanpa daftar `loaded` (klien
 * lama), tidak ada yang dilepas.
 */
export function planSessionChanges(
  loaded: readonly string[],
  chosen: readonly string[],
): { remove: string[]; add: string[] } {
  const chosenSet = new Set(chosen);
  const loadedSet = new Set(loaded);
  return {
    remove: [...loadedSet].filter((id) => !chosenSet.has(id)),
    add: [...chosenSet],
  };
}

type SessionsTable = {
  select(columns: string): {
    eq(
      column: string,
      value: string,
    ): PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>;
  };
};

/** Jumlah sesi sebuah wedding; null bila gagal dibaca (pemanggil menolak, tidak menebak). */
export async function countWeddingSessions(
  from: (table: "event_sessions") => SessionsTable,
  weddingId: string,
): Promise<number | null> {
  const { data, error } = await from("event_sessions").select("id").eq("wedding_id", weddingId);
  if (error || !data) return null;
  return data.length;
}
