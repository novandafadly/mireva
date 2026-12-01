import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCheckRateLimits = vi.fn();
const mockRpc = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("@/lib/rate-limit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/rate-limit")>();
  return {
    ...actual,
    checkRateLimits: (...args: unknown[]) => mockCheckRateLimits(...args),
  };
});
vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({ rpc: (...args: unknown[]) => mockRpc(...args) }),
}));

import { POST } from "./route";

describe("POST /api/public/opened", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("mengembalikan 429 dengan Cache-Control no-store saat rate limit tercapai", async () => {
    mockCheckRateLimits.mockResolvedValueOnce({
      allowed: false,
      currentCount: 31,
      resetAt: null,
      retryAfterSeconds: 42,
    });

    const req = new NextRequest("http://localhost/api/public/opened", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.10" },
      body: JSON.stringify({ token: "a".repeat(22) }),
    });

    const res = await POST(req);
    expect(res.status).toBe(429);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("retry-after")).toBe("42");
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("memanggil rpc_mark_invitation_opened dan mengembalikan no-store", async () => {
    mockCheckRateLimits.mockResolvedValueOnce({
      allowed: true,
      currentCount: 1,
      resetAt: null,
      retryAfterSeconds: 60,
    });
    mockRpc.mockResolvedValueOnce({ data: true, error: null });

    const token = "b".repeat(22);
    const req = new NextRequest("http://localhost/api/public/opened", {
      method: "POST",
      headers: { "content-type": "application/json", "cf-connecting-ip": "203.0.113.11" },
      body: JSON.stringify({ token }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(mockCheckRateLimits).toHaveBeenCalledWith([
      { key: "opened:ip:203.0.113.11", limit: 30, windowSeconds: 60 },
      { key: `opened:token:${token}`, limit: 3, windowSeconds: 60 },
    ]);
    expect(mockRpc).toHaveBeenCalledWith("rpc_mark_invitation_opened", {
      p_invite_token: token,
    });
  });
});
