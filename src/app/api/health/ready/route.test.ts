import { beforeEach, describe, expect, it, vi } from "vitest";
import { createReadinessHandler } from "./readiness";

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
