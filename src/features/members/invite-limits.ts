import type { RateLimitCheck, RateLimitResult } from "@/lib/rate-limit";
import type { MemberErrorKey } from "./errors";

/** Undangan aktif (belum diterima, dicabut, atau kedaluwarsa) per wedding. */
export const INVITE_MAX_PENDING = 20;

export const INVITE_RATE_POLICIES = {
  user: { limit: 10, windowSeconds: 3600 },
  wedding: { limit: 20, windowSeconds: 3600 },
} as const;

export type InviteGuardDeps = {
  userId: string;
  weddingId: string;
  checkLimits: (checks: readonly RateLimitCheck[]) => Promise<RateLimitResult>;
  countPending: () => Promise<number>;
};

/**
 * Pengaman pembuatan undangan anggota: batas laju per pengguna dan per wedding, lalu batas
 * undangan tertunda. Mengembalikan kunci galat, atau null bila boleh lanjut. Gagal tertutup
 * bila penyimpanan batas laju bermasalah.
 */
export async function guardInviteCreation(deps: InviteGuardDeps): Promise<MemberErrorKey | null> {
  try {
    const rate = await deps.checkLimits([
      { key: `invite:user:${deps.userId}`, ...INVITE_RATE_POLICIES.user },
      { key: `invite:wedding:${deps.weddingId}`, ...INVITE_RATE_POLICIES.wedding },
    ]);
    if (!rate.allowed) return "rateLimited";
    const pending = await deps.countPending();
    if (pending >= INVITE_MAX_PENDING) return "tooManyPending";
  } catch {
    return "generic";
  }
  return null;
}
