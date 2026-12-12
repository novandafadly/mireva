import "server-only";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/**
 * Mengambil Cloudflare Turnstile site key di server secara runtime (menghindari inlining
 * `undefined` oleh bundler saat image Docker dibangun tanpa variabel opsional).
 * Mendukung `TURNSTILE_SITE_KEY` (runtime server) maupun `NEXT_PUBLIC_TURNSTILE_SITE_KEY`.
 */
export function getTurnstileSiteKey(): string | undefined {
  const env = process.env;
  const runtimeKey = env["TURNSTILE_SITE_KEY"]?.trim();
  if (runtimeKey) return runtimeKey;
  const publicKey = env["NEXT_PUBLIC_TURNSTILE_SITE_KEY"]?.trim();
  return publicKey || undefined;
}

/**
 * Memverifikasi token Cloudflare Turnstile di server.
 * Tanpa `TURNSTILE_SECRET_KEY` verifikasi dilewati ("skipped") dan perlindungan
 * bergantung pada rate limit; dengan kunci, token wajib sah dan error jaringan
 * dianggap gagal (fail closed).
 */
export async function verifyTurnstile(
  token: string | undefined,
  ip: string,
): Promise<boolean | "skipped"> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) return "skipped";
  if (!token) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip && ip !== "unknown") body.set("remoteip", ip);
    const response = await fetch(VERIFY_URL, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;
    const result = (await response.json()) as { success?: boolean };
    return result.success === true;
  } catch {
    return false;
  }
}
