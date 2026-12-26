type Env = Record<string, string | undefined>;

/**
 * Kunci rahasia Turnstile terisi tetapi kunci situs kosong: server menolak setiap token
 * (fail closed) sementara widget tidak pernah tampil, sehingga formulir terkunci bagi
 * semua orang. Kunci situs dibaca saat jalan dari env container, bukan variabel build.
 */
export function turnstileMisconfigured(env: Env = process.env): boolean {
  const secret = env["TURNSTILE_SECRET_KEY"]?.trim();
  if (!secret) return false;
  const site = env["TURNSTILE_SITE_KEY"]?.trim() || env["NEXT_PUBLIC_TURNSTILE_SITE_KEY"]?.trim();
  return !site;
}
