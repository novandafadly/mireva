/**
 * Aturan cache service worker untuk data pribadi. Dipisah dari `sw.ts` supaya bisa diuji tanpa
 * lingkungan worker.
 *
 * Prinsip: halaman `/app`, API, halaman masuk/daftar, tautan bertoken (`?to=`, `/gabung/`) tidak
 * pernah disimpan di cache peramban, karena perangkat bisa dipakai bergantian. Mode crew adalah
 * pengecualian yang disengaja: cangkangnya harus terbuka tanpa sinyal di lokasi acara, dan data
 * tamunya hidup di IndexedDB (bukan di cache ini).
 */

export const CREW_CACHE_NAME = "crew-pages";

/** Cache bawaan Serwist yang bisa memuat halaman atau respons pribadi. */
export const PRIVATE_CACHE_NAMES = [
  "pages",
  "pages-rsc",
  "pages-rsc-prefetch",
  "others",
  "apis",
  "next-data",
  "static-data-assets",
  "cross-origin",
] as const;

const PRIVATE_PREFIXES = [
  "/app",
  "/api",
  "/auth",
  "/gabung",
  "/masuk",
  "/daftar",
  "/lupa-sandi",
  "/atur-sandi",
] as const;

type Matchable = { url: URL; sameOrigin: boolean };

function underPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** Permintaan ke rute yang memuat data pribadi atau token sekali pakai: selalu ke jaringan. */
export function isPrivateRequest({ url, sameOrigin }: Matchable): boolean {
  if (!sameOrigin) return false;
  if (PRIVATE_PREFIXES.some((prefix) => underPrefix(url.pathname, prefix))) return true;
  // Halaman undangan bertoken menampilkan nama tamu dan QR pribadinya.
  if (underPrefix(url.pathname, "/u") && url.searchParams.has("to")) return true;
  return false;
}

/** Cangkang mode crew: boleh disimpan agar bisa dibuka luring. */
export function isCrewShellRequest({ url, sameOrigin }: Matchable): boolean {
  return sameOrigin && underPrefix(url.pathname, "/crew");
}

/** Halaman crew yang dipanaskan ke cache saat crew pertama kali membuka mode ini. */
export function crewWarmupUrls(token: string): string[] {
  const base = `/crew/${encodeURIComponent(token)}`;
  return [base, `${base}/scan`, `${base}/cari`, `${base}/tamu-baru`, `${base}/panduan`];
}

type CacheLike = { put(request: string, response: Response): Promise<void> };
type CacheStorageLike = {
  open(name: string): Promise<CacheLike>;
  keys(): Promise<string[]>;
  delete(name: string): Promise<boolean>;
};

/**
 * Menyimpan halaman crew ke cache sebelum perangkat kehilangan sinyal. Mengembalikan jumlah
 * halaman yang berhasil disimpan; kegagalan satu halaman tidak menghentikan yang lain.
 */
export async function warmCrewPages(
  token: string,
  storage: CacheStorageLike,
  fetchPage: (url: string) => Promise<Response>,
): Promise<number> {
  const cache = await storage.open(CREW_CACHE_NAME);
  let stored = 0;
  for (const url of crewWarmupUrls(token)) {
    try {
      const response = await fetchPage(url);
      if (!response.ok) continue;
      await cache.put(url, response);
      stored += 1;
    } catch {
      // Jaringan putus: halaman lain tetap dicoba, dan sinkron berikutnya mengulang.
    }
  }
  return stored;
}

/**
 * Hapus cache yang mungkin memuat halaman atau respons pribadi. Cache crew dan IndexedDB
 * (antrean check-in yang belum terkirim) tidak disentuh.
 */
export async function clearPrivateCaches(storage: CacheStorageLike): Promise<string[]> {
  const existing = await storage.keys();
  const doomed = existing.filter((name) =>
    (PRIVATE_CACHE_NAMES as readonly string[]).includes(name),
  );
  await Promise.all(doomed.map((name) => storage.delete(name)));
  return doomed;
}
