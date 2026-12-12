import { createHash } from "node:crypto";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockRpc = vi.fn();
const mockRevalidateTag = vi.fn();
const mockFrom = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidateTag: (...args: unknown[]) => mockRevalidateTag(...args),
}));
vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: (...args: unknown[]) => mockFrom(...args),
  }),
}));

import { POST } from "./route";

const SERVER_KEY = "SB-Mid-server-test-key";

function notification(overrides: Record<string, string> = {}) {
  const base = {
    order_id: "MIR-0123456789abcdef",
    status_code: "200",
    gross_amount: "149000.00",
    transaction_status: "settlement",
    transaction_id: "trx-1",
    ...overrides,
  };
  const signature_key = createHash("sha512")
    .update(`${base.order_id}${base.status_code}${base.gross_amount}${SERVER_KEY}`)
    .digest("hex");
  return { ...base, signature_key, ...("signature_key" in overrides ? overrides : {}) };
}

function request(body: unknown, raw?: string) {
  return new NextRequest("http://localhost/api/webhooks/payment", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: raw ?? JSON.stringify(body),
  });
}

describe("POST /api/webhooks/payment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "pk");
    vi.stubEnv("SUPABASE_SECRET_KEY", "sk");
    vi.stubEnv("PAYMENT_PROVIDER", "midtrans");
    vi.stubEnv("MIDTRANS_SERVER_KEY", SERVER_KEY);
    mockRpc.mockResolvedValue({ data: "applied", error: null });
    mockFrom.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: { wedding_id: "w1" }, error: null }),
        }),
      }),
    });
  });

  it("menolak signature palsu dengan 401 dan tidak menyentuh database", async () => {
    const res = await POST(request(notification({ signature_key: "f".repeat(128) })));
    expect(res.status).toBe(401);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("menolak tanpa konfigurasi gateway (503) dan JSON rusak (400)", async () => {
    vi.stubEnv("MIDTRANS_SERVER_KEY", "");
    expect((await POST(request(notification()))).status).toBe(503);
    vi.stubEnv("MIDTRANS_SERVER_KEY", SERVER_KEY);
    expect((await POST(request(null, "{bukan json"))).status).toBe(400);
  });

  it("menolak body terlalu besar", async () => {
    const res = await POST(request({ pad: "x".repeat(70_000) }));
    expect(res.status).toBe(413);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("meneruskan notifikasi valid ke rpc_apply_payment_event dengan nominal integer", async () => {
    const res = await POST(request(notification()));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(mockRpc).toHaveBeenCalledWith(
      "rpc_apply_payment_event",
      expect.objectContaining({
        p_provider: "midtrans",
        p_provider_order_id: "MIR-0123456789abcdef",
        p_gross_amount: 149000,
        p_target_status: "paid",
      }),
    );
  });

  it("membatalkan cache undangan setelah event diterapkan agar watermark mengikuti paket", async () => {
    mockFrom.mockImplementation((table: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: table === "orders" ? { wedding_id: "w1" } : { slug: "Rina-Dan-Budi" },
            error: null,
          }),
        }),
      }),
    }));
    await POST(request(notification()));
    expect(mockRevalidateTag).toHaveBeenCalledWith("invitation:rina-dan-budi", "max");
  });

  it("duplicate dibalas 200 tanpa revalidate; status tak dikenal dibalas 200 tanpa RPC", async () => {
    mockRpc.mockResolvedValueOnce({ data: "duplicate", error: null });
    expect((await POST(request(notification()))).status).toBe(200);
    expect(mockRevalidateTag).not.toHaveBeenCalled();

    mockRpc.mockClear();
    const res = await POST(request(notification({ transaction_status: "authorize" })));
    expect(res.status).toBe(200);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("membalas 500 saat database gagal supaya gateway mengirim ulang", async () => {
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: "boom" } });
    expect((await POST(request(notification()))).status).toBe(500);
  });

  it("menolak nominal pecahan (400)", async () => {
    const res = await POST(request(notification({ gross_amount: "149000.50" })));
    expect(res.status).toBe(400);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("provider fake ditolak di produksi", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "production");
    const res = await POST(request(notification()));
    expect(res.status).toBe(503);
  });
});
