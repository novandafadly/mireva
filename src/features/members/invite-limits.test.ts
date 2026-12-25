import { describe, expect, it, vi } from "vitest";
import { guardInviteCreation, INVITE_MAX_PENDING, INVITE_RATE_POLICIES } from "./invite-limits";

const ok = { allowed: true, currentCount: 1, resetAt: null, retryAfterSeconds: 0 };
const blocked = { allowed: false, currentCount: 99, resetAt: null, retryAfterSeconds: 30 };

describe("guardInviteCreation", () => {
  it("lolos bila batas laju dan jumlah tertunda aman", async () => {
    const checkLimits = vi.fn(async (_checks: readonly { key: string }[]) => ok);
    const result = await guardInviteCreation({
      userId: "u1",
      weddingId: "w1",
      checkLimits,
      countPending: async () => 3,
    });
    expect(result).toBeNull();
    const checks = checkLimits.mock.calls[0]![0];
    expect(checks.map((c) => c.key)).toEqual(["invite:user:u1", "invite:wedding:w1"]);
  });

  it("menolak saat batas laju terlampaui tanpa menghitung undangan tertunda", async () => {
    const countPending = vi.fn(async () => 0);
    const result = await guardInviteCreation({
      userId: "u1",
      weddingId: "w1",
      checkLimits: async () => blocked,
      countPending,
    });
    expect(result).toBe("rateLimited");
    expect(countPending).not.toHaveBeenCalled();
  });

  it("menolak saat undangan tertunda sudah mencapai batas", async () => {
    const result = await guardInviteCreation({
      userId: "u1",
      weddingId: "w1",
      checkLimits: async () => ok,
      countPending: async () => INVITE_MAX_PENDING,
    });
    expect(result).toBe("tooManyPending");
  });

  it("gagal tertutup (generic) bila pengecekan batas laju melempar galat", async () => {
    const result = await guardInviteCreation({
      userId: "u1",
      weddingId: "w1",
      checkLimits: async () => {
        throw new Error("down");
      },
      countPending: async () => 0,
    });
    expect(result).toBe("generic");
  });

  it("batas per pengguna lebih ketat dari per wedding", () => {
    expect(INVITE_RATE_POLICIES.user.limit).toBeLessThanOrEqual(INVITE_RATE_POLICIES.wedding.limit);
  });
});
