import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const rpcMock = vi.fn();
const removeMock = vi.fn();
const envMock = vi.fn();

vi.mock("@/lib/env", () => ({
  serverEnv: () => envMock(),
}));

vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({
    rpc: rpcMock,
    storage: {
      from: () => ({
        remove: removeMock,
      }),
    },
  }),
}));

import { POST } from "./route";

describe("POST /api/cron/maintenance", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    envMock.mockReturnValue({
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "pub",
      SUPABASE_SECRET_KEY: "sec",
      CRON_SECRET: "super-cron-secret-123",
    });
  });

  it("mengembalikan 503 bila CRON_SECRET belum dikonfigurasi", async () => {
    envMock.mockReturnValue({
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "pub",
      SUPABASE_SECRET_KEY: "sec",
      CRON_SECRET: undefined,
    });

    const res = await POST(
      new Request("http://localhost/api/cron/maintenance", { method: "POST" }),
    );
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("mengembalikan 401 bila Bearer token salah atau kosong", async () => {
    const res = await POST(
      new Request("http://localhost/api/cron/maintenance", {
        method: "POST",
        headers: { authorization: "Bearer wrong-secret" },
      }),
    );
    expect(res.status).toBe(401);
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("menjalankan prune rate_limits, GC orphan files, dan menulis audit_logs", async () => {
    rpcMock
      .mockResolvedValueOnce({ data: 12, error: null })
      .mockResolvedValueOnce({
        data: [
          { bucket_id: "wedding-files", path: "w-1/orphan-a.pdf" },
          { bucket_id: "wedding-files", path: "w-2/orphan-b.jpg" },
        ],
        error: null,
      })
      .mockResolvedValueOnce({ data: 3, error: null })
      .mockResolvedValueOnce({ data: "audit-1", error: null });
    removeMock.mockResolvedValueOnce({
      data: [{ name: "w-1/orphan-a.pdf" }, { name: "w-2/orphan-b.jpg" }],
      error: null,
    });

    const res = await POST(
      new Request("http://localhost/api/cron/maintenance", {
        method: "POST",
        headers: { authorization: "Bearer super-cron-secret-123" },
      }),
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = (await res.json()) as Record<string, unknown>;
    expect(body).toEqual({
      ok: true,
      prunedRateLimits: 12,
      orphanFilesFound: 2,
      orphanFilesDeleted: 2,
      expiredRegistryClaims: 3,
    });
    expect(removeMock).toHaveBeenCalledWith(["w-1/orphan-a.pdf", "w-2/orphan-b.jpg"]);
    expect(rpcMock).toHaveBeenCalledWith("rpc_write_audit_log", expect.any(Object));
  });
});
