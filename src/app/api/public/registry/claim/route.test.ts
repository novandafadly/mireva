import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));

const checkRateLimitsMock = vi.fn();
const rpcMock = vi.fn();

vi.mock("@/lib/rate-limit", async () => {
  const actual = await vi.importActual<typeof import("@/lib/rate-limit")>("@/lib/rate-limit");
  return {
    ...actual,
    checkRateLimits: (...args: unknown[]) => checkRateLimitsMock(...args),
  };
});

vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({ rpc: rpcMock }),
}));

import { POST } from "./route";

function makeReq(body: unknown) {
  return new Request("http://localhost/api/public/registry/claim", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.10" },
    body: JSON.stringify(body),
  }) as unknown as NextRequest;
}

describe("POST /api/public/registry/claim", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    checkRateLimitsMock.mockResolvedValue({
      allowed: true,
      currentCount: 1,
      resetAt: null,
      retryAfterSeconds: 0,
    });
  });

  it("memakai batas laju lebih ketat saat tanpa inviteToken dan mengembalikan 429 saat terlampaui", async () => {
    checkRateLimitsMock.mockResolvedValueOnce({
      allowed: false,
      currentCount: 5,
      resetAt: null,
      retryAfterSeconds: 45,
    });

    const res = await POST(
      makeReq({
        slug: "rina-dimas",
        itemId: "11111111-1111-4111-8111-111111111111",
        claimerName: "Budi",
      }),
    );
    expect(res.status).toBe(429);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(checkRateLimitsMock).toHaveBeenCalledWith([
      expect.objectContaining({ key: "pub:reg:anon:ip:203.0.113.10", limit: 4 }),
      expect.objectContaining({ key: "pub:reg:slug:rina-dimas", limit: 20 }),
    ]);
  });

  it("mengembalikan 409 Conflict bila item sudah diklaim", async () => {
    rpcMock.mockResolvedValueOnce({ data: null, error: { message: "item_already_claimed" } });

    const res = await POST(
      makeReq({
        slug: "rina-dimas",
        itemId: "11111111-1111-4111-8111-111111111111",
        claimerName: "Budi",
        inviteToken: "valid_token_123456789012",
      }),
    );
    expect(res.status).toBe(409);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("mengembalikan 200 saat klaim berhasil via rpc_claim_registry_item", async () => {
    rpcMock.mockResolvedValueOnce({
      data: { claim_id: "c-1", status: "pending" },
      error: null,
    });

    const res = await POST(
      makeReq({
        slug: "rina-dimas",
        itemId: "11111111-1111-4111-8111-111111111111",
        claimerName: "Budi",
        amount: 500_000,
      }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("menyaring pesan galat Postgres tak dikenal menjadi claim_failed", async () => {
    rpcMock.mockResolvedValueOnce({
      data: null,
      error: { message: 'violates constraint "secret_internal_idx" on table "registry_claims"' },
    });

    const res = await POST(
      makeReq({
        slug: "rina-dimas",
        itemId: "11111111-1111-4111-8111-111111111111",
        claimerName: "Budi",
      }),
    );
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("claim_failed");
  });
});
