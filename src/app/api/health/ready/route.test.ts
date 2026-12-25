import { beforeEach, describe, expect, it, vi } from "vitest";
import { createReadinessHandler, probeDatabase } from "./readiness";

describe("GET /api/health/ready", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("menjawab 200 ready dengan Cache-Control no-store saat probe sehat", async () => {
    const probe = vi.fn().mockResolvedValue(true);
    const handler = createReadinessHandler({ probe, now: () => 1_000 });

    const response = await handler();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ status: "ready" });
    expect(probe).toHaveBeenCalledTimes(1);
  });

  it("menyimpan hasil probe di memori selama 10 detik lalu memeriksa ulang", async () => {
    let clock = 10_000;
    const probe = vi.fn().mockResolvedValue(true);
    const handler = createReadinessHandler({ probe, now: () => clock, ttlMs: 10_000 });

    await handler();
    clock += 9_999;
    await handler();
    expect(probe).toHaveBeenCalledTimes(1);

    clock += 1;
    await handler();
    expect(probe).toHaveBeenCalledTimes(2);
  });

  it("menjawab 503 degraded saat probe gagal tanpa membocorkan galat internal", async () => {
    const probe = vi.fn().mockRejectedValue(new Error("secret-connection-string"));
    const handler = createReadinessHandler({ probe, now: () => 5_000 });

    const response = await handler();
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = await response.json();
    expect(body).toEqual({ status: "degraded" });
    expect(JSON.stringify(body)).not.toContain("secret-connection-string");
  });
});

describe("probeDatabase", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://supabase.test");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "pk");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://site.test");
  });

  const answer = (status: number) =>
    vi.fn().mockResolvedValue(new Response(null, { status })) as unknown as typeof fetch;

  it("memanggil kueri REST ringan dengan limit 1", async () => {
    const fetcher = answer(200);
    await probeDatabase(fetcher);
    const [url] = (fetcher as unknown as ReturnType<typeof vi.fn>).mock.calls[0]!;
    expect(String(url)).toBe("http://supabase.test/rest/v1/weddings?select=id&limit=1");
  });

  it("siap saat database menjawab, termasuk ditolak RLS", async () => {
    expect(await probeDatabase(answer(200))).toBe(true);
    expect(await probeDatabase(answer(401))).toBe(true);
    expect(await probeDatabase(answer(403))).toBe(true);
  });

  it("tidak siap saat PostgREST menjawab 5xx karena database mati", async () => {
    expect(await probeDatabase(answer(503))).toBe(false);
    expect(await probeDatabase(answer(500))).toBe(false);
  });

  it("galat jaringan atau timeout dilempar ke pembungkus readiness sehingga 503", async () => {
    const fetcher = vi.fn().mockRejectedValue(new Error("timeout")) as unknown as typeof fetch;
    await expect(probeDatabase(fetcher)).rejects.toThrow("timeout");
    const handler = createReadinessHandler({
      probe: () => probeDatabase(fetcher),
      now: () => 1,
    });
    expect((await handler()).status).toBe(503);
  });
});
