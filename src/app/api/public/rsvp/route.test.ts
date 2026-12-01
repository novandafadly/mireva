import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCheckRateLimits = vi.fn();
const mockRpc = vi.fn();
const mockRevalidateTag = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidateTag: (...args: unknown[]) => mockRevalidateTag(...args),
}));
vi.mock("@/lib/rate-limit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/rate-limit")>();
  return {
    ...actual,
    checkRateLimits: (...args: unknown[]) => mockCheckRateLimits(...args),
  };
});
vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: null, error: null }),
        }),
      }),
    }),
  }),
}));

import { POST } from "./route";

const SESSION_ID = "11111111-1111-4111-8111-111111111111";

describe("POST /api/public/rsvp", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("mengembalikan 429 dengan no-store saat batas IP/token terlampaui", async () => {
    mockCheckRateLimits.mockResolvedValueOnce({
      allowed: false,
      currentCount: 11,
      resetAt: null,
      retryAfterSeconds: 50,
    });

    const req = new NextRequest("http://localhost/api/public/rsvp", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.2" },
      body: JSON.stringify({
        token: "c".repeat(22),
        responses: [{ eventSessionId: SESSION_ID, status: "attending", paxCount: 2 }],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(429);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("meneruskan ke rpc_submit_rsvp dan mengembalikan qrToken jika hadir", async () => {
    mockCheckRateLimits.mockResolvedValueOnce({
      allowed: true,
      currentCount: 1,
      resetAt: null,
      retryAfterSeconds: 60,
    });
    mockRpc.mockResolvedValueOnce({
      data: { guest_id: "g-1", attending_count: 1, qr_token: "q".repeat(22) },
      error: null,
    });

    const token = "d".repeat(22);
    const req = new NextRequest("http://localhost/api/public/rsvp", {
      method: "POST",
      headers: { "content-type": "application/json", "cf-connecting-ip": "198.51.100.3" },
      body: JSON.stringify({
        token,
        responses: [{ eventSessionId: SESSION_ID, status: "attending", paxCount: 2 }],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    const json = await res.json();
    expect(json).toEqual({ ok: true, attendingCount: 1, qrToken: "q".repeat(22) });
    expect(mockCheckRateLimits).toHaveBeenCalledWith([
      { key: "rsvp:ip:198.51.100.3", limit: 10, windowSeconds: 60 },
      { key: `rsvp:token:${token}`, limit: 5, windowSeconds: 60 },
    ]);
  });

  it("memetakan rsvp_deadline_passed menjadi 422 dengan no-store", async () => {
    mockCheckRateLimits.mockResolvedValueOnce({
      allowed: true,
      currentCount: 1,
      resetAt: null,
      retryAfterSeconds: 60,
    });
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { message: "rsvp_deadline_passed" },
    });

    const req = new NextRequest("http://localhost/api/public/rsvp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        token: "e".repeat(22),
        responses: [{ eventSessionId: SESSION_ID, status: "attending", paxCount: 1 }],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(422);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(await res.json()).toEqual({ error: "rsvp_deadline_passed" });
  });
});
