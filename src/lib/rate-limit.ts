import "server-only";
import { createServiceClient } from "@/lib/supabase/service";

export type RateLimitCheck = {
  key: string;
  limit: number;
  windowSeconds: number;
};

export type RateLimitResult = {
  allowed: boolean;
  currentCount: number;
  resetAt: string | null;
  retryAfterSeconds: number;
};

/**
 * Batas awal terpusat (docs/plan/02-architecture-and-security.md §4).
 * Endpoint crew pasca-login dibatasi per perangkat (bukan IP venue NAT).
 */
export const RATE_LIMIT_POLICIES = {
  publicRsvpIp: { limit: 60, windowSeconds: 60 },
  publicRsvpToken: { limit: 5, windowSeconds: 60 },
  publicOpenedIp: { limit: 120, windowSeconds: 60 },
  publicOpenedToken: { limit: 3, windowSeconds: 60 },
  crewSessionIp: { limit: 10, windowSeconds: 60 },
  crewGuestsDevice: { limit: 120, windowSeconds: 60 },
  crewCheckinsDevice: { limit: 60, windowSeconds: 60 },
  publicRegistryClaimIp: { limit: 10, windowSeconds: 60 },
  publicRegistryClaimAnonIp: { limit: 4, windowSeconds: 60 },
  publicRegistryClaimSlug: { limit: 20, windowSeconds: 60 },
  // Jaringan venue memakai satu IP bersama: batas IP longgar, batas per slug lebih besar lagi.
  aiAssistantUser: { limit: 10, windowSeconds: 60 },
  aiReceiptScanUser: { limit: 10, windowSeconds: 60 },
  publicAlbumIp: { limit: 120, windowSeconds: 60 },
  publicAlbumSlug: { limit: 600, windowSeconds: 60 },
  // Masuk, daftar, lupa sandi, dan kirim ulang: batas per IP klien dan per email.
  authIp: { limit: 20, windowSeconds: 60 },
  authEmail: { limit: 8, windowSeconds: 600 },
} as const;

/**
 * Ekstrak IP klien. Nginx menimpa `X-Real-IP` dan `X-Forwarded-For` dengan alamat
 * sambungan sebenarnya, jadi keduanya tidak bisa dipalsukan klien. `CF-Connecting-IP`
 * lolos apa adanya dari klien, sehingga hanya dipercaya bila origin dikunci ke IP
 * Cloudflare (`TRUST_CF_CONNECTING_IP=true`); bila tidak, penyerang bisa memutar
 * header ini untuk menghindari rate limit.
 */
export function clientIpFromHeaders(headers: Headers): string {
  if (process.env.TRUST_CF_CONNECTING_IP === "true") {
    const cfIp = headers.get("cf-connecting-ip")?.trim();
    if (cfIp) return cfIp;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;
  return "unknown";
}

export async function checkRateLimit(check: RateLimitCheck): Promise<RateLimitResult> {
  const supabase = createServiceClient();
  const { data, error } = await supabase.rpc("rpc_hit_rate_limit", {
    p_key: check.key,
    p_limit: check.limit,
    p_window_seconds: check.windowSeconds,
  });
  if (error) {
    throw new Error(`Rate limit check failed: ${error.message}`);
  }
  const row = Array.isArray(data) ? data[0] : data;
  const allowed = Boolean(row?.allowed);
  const currentCount = Number(row?.current_count ?? 1);
  const resetAt = typeof row?.reset_at === "string" ? row.reset_at : null;
  const retryAfterSeconds = resetAt
    ? Math.max(1, Math.ceil((new Date(resetAt).getTime() - Date.now()) / 1000))
    : check.windowSeconds;

  return { allowed, currentCount, resetAt, retryAfterSeconds };
}

/** Evaluasi beberapa aturan rate limit berurutan; berhenti pada pelanggaran pertama. */
export async function checkRateLimits(checks: readonly RateLimitCheck[]): Promise<RateLimitResult> {
  let last: RateLimitResult = {
    allowed: true,
    currentCount: 0,
    resetAt: null,
    retryAfterSeconds: 0,
  };
  for (const check of checks) {
    last = await checkRateLimit(check);
    if (!last.allowed) return last;
  }
  return last;
}
