const MAX_OG_COVER_BYTES = 2 * 1024 * 1024;
const ALLOWED_OG_MIMES = new Set(["image/jpeg", "image/png"]);

/** Memastikan URL foto sampul OG bertipe HTTPS publik (cegah SSRF ke jaringan lokal/privat). */
export function isSafePublicHttpsUrl(rawUrl: string): boolean {
  if (!rawUrl) return false;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;

  const host = parsed.hostname.toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
    return false;
  }
  // Tolak IPv6 literal lokal/privat
  if (host.startsWith("[")) return false;
  // Tolak IPv4 literal privat, loopback, link-local, dan unspecified
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Mengunduh foto sampul undangan dengan aman (timeout 3 dtk, maks 2 MB, hanya JPEG/PNG)
 * menjadi data URL base64 agar ImageResponse Satori tidak pernah gagal 500 karena gambar eksternal.
 */
export async function fetchSafeOgCoverDataUrl(
  rawUrl: string,
  fetchFn: typeof fetch = fetch,
): Promise<string | null> {
  if (!isSafePublicHttpsUrl(rawUrl)) return null;
  try {
    const res = await fetchFn(rawUrl, {
      redirect: "error",
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;

    const rawMime =
      (res.headers.get("content-type") ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
    if (!ALLOWED_OG_MIMES.has(rawMime)) return null;

    const lengthHeader = Number(res.headers.get("content-length") ?? "0");
    if (Number.isFinite(lengthHeader) && lengthHeader > MAX_OG_COVER_BYTES) return null;

    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_OG_COVER_BYTES) return null;

    return `data:${rawMime};base64,${Buffer.from(bytes).toString("base64")}`;
  } catch {
    return null;
  }
}
