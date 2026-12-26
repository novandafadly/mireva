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
    const checks: RateLimitCheck[] = [
      {
        key: `auth:${action}:ip:${ip}`,
        limit: RATE_LIMIT_POLICIES.authIp.limit,
        windowSeconds: RATE_LIMIT_POLICIES.authIp.windowSeconds,
      },
    ];
    if (email) {
      checks.push({
        key: `auth:${action}:email:${email.trim().toLowerCase()}`,
        limit: RATE_LIMIT_POLICIES.authEmail.limit,
        windowSeconds: RATE_LIMIT_POLICIES.authEmail.windowSeconds,
      });
    }
    return (await checkRateLimits(checks)).allowed;
  } catch {
    return true;
  }
}
