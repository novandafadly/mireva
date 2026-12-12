import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { getTurnstileSiteKey, verifyTurnstile } from "./turnstile";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("getTurnstileSiteKey", () => {
  it("mengembalikan undefined bila tidak disetel atau hanya spasi", () => {
    vi.stubEnv("TURNSTILE_SITE_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "   ");
    expect(getTurnstileSiteKey()).toBeUndefined();
  });

  it("membaca NEXT_PUBLIC_TURNSTILE_SITE_KEY yang sudah di-trim saat runtime", () => {
    vi.stubEnv("TURNSTILE_SITE_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "  site-key-pub  ");
    expect(getTurnstileSiteKey()).toBe("site-key-pub");
  });

  it("mengutamakan TURNSTILE_SITE_KEY server runtime bila tersedia", () => {
    vi.stubEnv("TURNSTILE_SITE_KEY", "site-key-runtime");
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "site-key-pub");
    expect(getTurnstileSiteKey()).toBe("site-key-runtime");
  });
});

describe("verifyTurnstile", () => {
  it("skips verification when no secret is configured", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await verifyTurnstile(undefined, "1.2.3.4")).toBe("skipped");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a missing token when a secret is configured", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await verifyTurnstile(undefined, "1.2.3.4")).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("accepts a token that Cloudflare confirms", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ success: true }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await verifyTurnstile("tok", "1.2.3.4")).toBe(true);
    const body = fetchMock.mock.calls[0]?.[1]?.body as URLSearchParams;
    expect(body.get("secret")).toBe("secret");
    expect(body.get("response")).toBe("tok");
    expect(body.get("remoteip")).toBe("1.2.3.4");
  });

  it("rejects a token Cloudflare refuses and fails closed on network errors", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ success: false })));
    expect(await verifyTurnstile("tok", "1.2.3.4")).toBe(false);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    expect(await verifyTurnstile("tok", "1.2.3.4")).toBe(false);
  });
});
