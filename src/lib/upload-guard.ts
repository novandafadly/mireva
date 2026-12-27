/**
 * Unggahan yang terputus jaringan melempar galat (fetch gagal, koneksi hilang), bukan
 * mengembalikan `{ error }`. Tanpa penjaga ini galat lolos dari handler dan pengguna tidak
 * melihat pesan apa pun. Mengembalikan `fallback` bila `run` melempar.
 */
export async function withNetworkFallback<T>(run: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await run();
  } catch {
    return fallback;
  }
}
