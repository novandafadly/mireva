/** Batas baris per permintaan PostgREST (default Supabase): hasil lebih dari ini terpotong diam-diam. */
export const PAGE_SIZE = 1000;

type PageResult<T> = { data: T[] | null; error: { message: string } | null };

/**
 * Mengambil semua baris dengan membaca per halaman sampai habis. `fetchPage` harus memakai
 * urutan yang stabil (mis. `order("id")`) supaya halaman tidak saling tumpang tindih atau
 * melewatkan baris. Galat dilempar, bukan diubah menjadi daftar kosong.
 */
export async function fetchAllRows<T>(
  fetchPage: (from: number, to: number) => PromiseLike<PageResult<T>>,
  pageSize: number = PAGE_SIZE,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    const page = data ?? [];
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

/**
 * Seperti `fetchAllRows`, tetapi mengembalikan bentuk `{ data, error }` agar cocok dengan kode
 * yang sudah memeriksa `.error` pada hasil query. Galat di halaman mana pun menjadi `error`,
 * dan `data` kosong, jadi penerima tidak pernah memakai data yang terpotong.
 */
export async function fetchAllResult<T>(
  fetchPage: (from: number, to: number) => PromiseLike<PageResult<T>>,
  pageSize: number = PAGE_SIZE,
): Promise<{ data: T[]; error: { message: string } | null }> {
  try {
    return { data: await fetchAllRows(fetchPage, pageSize), error: null };
  } catch (err) {
    return { data: [], error: { message: err instanceof Error ? err.message : "query_failed" } };
  }
}
