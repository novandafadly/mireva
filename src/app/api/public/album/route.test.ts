import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));

const checkRateLimitsMock = vi.fn();
const rpcMock = vi.fn();
const signedUploadMock = vi.fn();
const deleteEqMock = vi.fn();
const verifyMock = vi.fn();

vi.mock("@/lib/rate-limit", async () => {
  const actual = await vi.importActual<typeof import("@/lib/rate-limit")>("@/lib/rate-limit");
  return { ...actual, checkRateLimits: (...args: unknown[]) => checkRateLimitsMock(...args) };
});
vi.mock("@/lib/turnstile", () => ({
  verifyTurnstile: (...args: unknown[]) => verifyMock(...args),
}));
vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({
    rpc: rpcMock,
    storage: { from: () => ({ createSignedUploadUrl: signedUploadMock }) },
    from: () => ({ delete: () => ({ eq: deleteEqMock }) }),
  }),
}));

import { POST } from "./route";

const valid = { slug: "Rina-Budi", mimeType: "image/jpeg", size: 1000, consent: true };

function makeReq(body: unknown, raw?: string) {
  return new Request("http://localhost/api/public/album", {
    method: "POST",
    headers: { "content-type": "application/json", "x-real-ip": "203.0.113.7" },
    body: raw ?? JSON.stringify(body),
  }) as unknown as NextRequest;
}

describe("POST /api/public/album", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    checkRateLimitsMock.mockResolvedValue({
      allowed: true,
      currentCount: 1,
      resetAt: null,
      retryAfterSeconds: 0,
    });
    verifyMock.mockResolvedValue("skipped");
    rpcMock.mockResolvedValue({ data: { photo_id: "p1", path: "w/album/p1.jpg" }, error: null });
    signedUploadMock.mockResolvedValue({ data: { token: "tok" }, error: null });
    deleteEqMock.mockResolvedValue({ error: null });
  });

  it("issues a signed upload URL for a consented upload", async () => {
    const res = await POST(makeReq(valid));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, path: "w/album/p1.jpg", token: "tok" });
    expect(rpcMock).toHaveBeenCalledWith(
      "rpc_reserve_album_photo",
      expect.objectContaining({ p_slug: "rina-budi", p_consent: true }),
    );
  });

  it("rejects missing consent before touching the database", async () => {
    const res = await POST(makeReq({ ...valid, consent: false }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("consent_required");
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("rejects SVG and oversized files", async () => {
    expect((await POST(makeReq({ ...valid, mimeType: "image/svg+xml" }))).status).toBe(400);
    expect((await POST(makeReq({ ...valid, size: 9_000_000 }))).status).toBe(400);
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("rejects oversized bodies and invalid JSON", async () => {
    expect((await POST(makeReq(null, "x".repeat(9000)))).status).toBe(413);
    expect((await POST(makeReq(null, "{nope"))).status).toBe(400);
  });

  it("rate limits per IP and slug, keyed on the venue-friendly policy", async () => {
    checkRateLimitsMock.mockResolvedValueOnce({
      allowed: false,
      currentCount: 999,
      resetAt: null,
      retryAfterSeconds: 30,
    });
    const res = await POST(makeReq(valid));
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("30");
    expect(checkRateLimitsMock).toHaveBeenCalledWith([
      expect.objectContaining({ key: "pub:album:ip:203.0.113.7", limit: 120 }),
      expect.objectContaining({ key: "pub:album:slug:rina-budi", limit: 600 }),
    ]);
  });

  it("rejects a failed Turnstile check", async () => {
    verifyMock.mockResolvedValueOnce(false);
    expect((await POST(makeReq(valid))).status).toBe(403);
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it.each([
    ["album_quota_exceeded", 409],
    ["album_not_enabled", 403],
    ["album_unavailable", 404],
  ])("maps database error %s to %i", async (message, status) => {
    rpcMock.mockResolvedValueOnce({ data: null, error: { message } });
    expect((await POST(makeReq(valid))).status).toBe(status);
  });

  it("releases the reservation when the signed URL cannot be issued", async () => {
    signedUploadMock.mockResolvedValueOnce({ data: null, error: { message: "boom" } });
    const res = await POST(makeReq(valid));
    expect(res.status).toBe(502);
    expect(deleteEqMock).toHaveBeenCalledWith("id", "p1");
  });
});
