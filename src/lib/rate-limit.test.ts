import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockRpc = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({ rpc: (...args: unknown[]) => mockRpc(...args) }),
}));

import { checkRateLimit, checkRateLimits, clientIpFromHeaders } from "./rate-limit";

describe("clientIpFromHeaders", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("mengabaikan cf-connecting-ip bila TRUST_CF_CONNECTING_IP tidak aktif (anti-spoof)", () => {
    const spoofed = new Headers({
      "cf-connecting-ip": "203.0.113.5",
      "x-real-ip": "192.0.2.9",
      "x-forwarded-for": "198.51.100.1, 10.0.0.1",
    });
    expect(clientIpFromHeaders(spoofed)).toBe("192.0.2.9");
    expect(clientIpFromHeaders(new Headers({ "cf-connecting-ip": "203.0.113.5" }))).toBe("unknown");
  });

  it("memakai cf-connecting-ip hanya saat origin dikunci ke Cloudflare", () => {
    vi.stubEnv("TRUST_CF_CONNECTING_IP", "true");
    const h = new Headers({ "cf-connecting-ip": "203.0.113.5", "x-real-ip": "192.0.2.9" });
    expect(clientIpFromHeaders(h)).toBe("203.0.113.5");
  });

  it("jatuh ke x-real-ip, lalu x-forwarded-for, lalu unknown", () => {
    const h1 = new Headers({
      "x-real-ip": "192.0.2.9",
      "x-forwarded-for": "198.51.100.1, 10.0.0.1",
    });
    expect(clientIpFromHeaders(h1)).toBe("192.0.2.9");
    const h2 = new Headers({ "x-forwarded-for": "198.51.100.1, 10.0.0.1" });
    expect(clientIpFromHeaders(h2)).toBe("198.51.100.1");
    expect(clientIpFromHeaders(new Headers())).toBe("unknown");
  });
});

describe("checkRateLimit & checkRateLimits", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("memanggil wrapper public.rpc_hit_rate_limit dan mengembalikan status allowed", async () => {
    const resetAt = new Date(Date.now() + 30_000).toISOString();
    mockRpc.mockResolvedValueOnce({
      data: [{ allowed: true, current_count: 1, reset_at: resetAt }],
      error: null,
    });

    const result = await checkRateLimit({ key: "rsvp:ip:1.2.3.4", limit: 10, windowSeconds: 60 });
    expect(mockRpc).toHaveBeenCalledWith("rpc_hit_rate_limit", {
      p_key: "rsvp:ip:1.2.3.4",
      p_limit: 10,
      p_window_seconds: 60,
    });
    expect(result.allowed).toBe(true);
    expect(result.currentCount).toBe(1);
    expect(result.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });

  it("berhenti pada aturan pertama yang ditolak di checkRateLimits", async () => {
    const resetAt = new Date(Date.now() + 45_000).toISOString();
    mockRpc.mockResolvedValueOnce({
      data: [{ allowed: false, current_count: 11, reset_at: resetAt }],
      error: null,
    });

    const result = await checkRateLimits([
      { key: "rsvp:ip:1.2.3.4", limit: 10, windowSeconds: 60 },
      { key: "rsvp:token:abc", limit: 5, windowSeconds: 60 },
    ]);

    expect(result.allowed).toBe(false);
    expect(mockRpc).toHaveBeenCalledTimes(1);
  });
});

describe("album venue policy", () => {
  it("lets 100 guests behind one venue IP upload within a minute", async () => {
    const { RATE_LIMIT_POLICIES } = await import("./rate-limit");
    expect(RATE_LIMIT_POLICIES.publicAlbumIp.limit).toBeGreaterThanOrEqual(100);
    expect(RATE_LIMIT_POLICIES.publicAlbumSlug.limit).toBeGreaterThan(
      RATE_LIMIT_POLICIES.publicAlbumIp.limit,
    );
  });
});
