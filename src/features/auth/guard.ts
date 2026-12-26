import "server-only";
import { headers } from "next/headers";
import {
  checkRateLimits,
  clientIpFromHeaders,
  RATE_LIMIT_POLICIES,
  type RateLimitCheck,
} from "@/lib/rate-limit";

export type AuthAction = "signin" | "signup" | "reset" | "resend";

/** Nama field yang diisi widget Turnstile di dalam formulir. */
export const TURNSTILE_FIELD = "cf-turnstile-response";

export function captchaTokenFrom(formData: FormData): string | undefined {
  const value = formData.get(TURNSTILE_FIELD);
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

/**
 * Batas laju per IP klien dan per email sebelum Auth dipanggil. Bila penyimpanan batas laju
 * sendiri bermasalah, permintaan tetap lewat: kegagalan pemeriksaan tidak boleh mengunci
 * semua orang dari masuk.
 */
export async function authAllowed(action: AuthAction, email: string | null): Promise<boolean> {
  try {
    const ip = clientIpFromHeaders(await headers());
    return (await checkRateLimits(authRateLimitChecks(action, email, ip))).allowed;
  } catch {
    return true;
  }
}

/**
 * Daftar batas yang diperiksa untuk satu percobaan. Untuk masuk, kunci email digabung dengan IP:
 * kunci email saja membiarkan siapa pun menahan login orang lain dengan sengaja salah sandi dari
 * mana saja. Batas per IP tetap membatasi satu sumber yang mencoba banyak email. Untuk daftar,
 * lupa sandi, dan kirim ulang, batas per email bertujuan membatasi email yang dikirim ke satu
 * alamat, jadi tidak digabung dengan IP.
 */
export function authRateLimitChecks(
  action: AuthAction,
  email: string | null,
  ip: string,
): RateLimitCheck[] {
  const checks: RateLimitCheck[] = [
    {
      key: `auth:${action}:ip:${ip}`,
      limit: RATE_LIMIT_POLICIES.authIp.limit,
      windowSeconds: RATE_LIMIT_POLICIES.authIp.windowSeconds,
    },
  ];
  if (email) {
    const normalized = email.trim().toLowerCase();
    checks.push({
      key:
        action === "signin"
          ? `auth:signin:email-ip:${normalized}:${ip}`
          : `auth:${action}:email:${normalized}`,
      limit: RATE_LIMIT_POLICIES.authEmail.limit,
      windowSeconds: RATE_LIMIT_POLICIES.authEmail.windowSeconds,
    });
  }
  return checks;
}
