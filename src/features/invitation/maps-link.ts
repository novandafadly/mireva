/**
 * Tautan peta untuk sesi acara. Memakai tautan yang diisi pemilik bila ada; bila kosong,
 * dibuat pencarian Google Maps dari nama dan alamat tempat supaya tamu tetap bisa membuka peta.
 * Mengembalikan string kosong bila tidak ada nama maupun alamat.
 */
export function resolveMapsUrl(mapsUrl: string, venueName: string, venueAddress: string): string {
  const explicit = mapsUrl.trim();
  if (explicit) return explicit;
  const query = [venueName, venueAddress]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ");
  if (!query) return "";
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
