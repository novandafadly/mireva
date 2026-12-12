import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCheckout } from "./gateway";

const order = {
  providerOrderId: "MIR-0123456789abcdef",
  amountIdr: 149000,
  itemName: "Paket Berbayar",
  finishUrl: "https://app.example/app/w/abc/pengaturan/paket",
};

describe("createCheckout", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("midtrans: memanggil Snap sandbox dengan Basic auth server key dan nominal integer", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          token: "tok",
          redirect_url: "https://app.sandbox.midtrans.com/snap/v4/redirection/tok",
        }),
        {
          status: 201,
        },
      ),
    );
    const result = await createCheckout(
      { provider: "midtrans", serverKey: "SB-Mid-server-xyz", isProduction: false },
      order,
    );
    expect(result).toEqual({
      ok: true,
      paymentUrl: "https://app.sandbox.midtrans.com/snap/v4/redirection/tok",
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://app.sandbox.midtrans.com/snap/v1/transactions");
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe(
      `Basic ${Buffer.from("SB-Mid-server-xyz:").toString("base64")}`,
    );
    const body = JSON.parse(String(init.body));
    expect(body.transaction_details).toEqual({
      order_id: order.providerOrderId,
      gross_amount: 149000,
    });
    expect(body.callbacks.finish).toBe(order.finishUrl);
    // Tidak mengirim data pribadi pengguna ke gateway.
    expect(body.customer_details).toBeUndefined();
  });

  it("midtrans produksi memakai host produksi", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          token: "t",
          redirect_url: "https://app.midtrans.com/snap/v4/redirection/t",
        }),
        { status: 201 },
      ),
    );
    await createCheckout(
      { provider: "midtrans", serverKey: "Mid-server-x", isProduction: true },
      order,
    );
    expect((fetchMock.mock.calls[0] as [string])[0]).toBe(
      "https://app.midtrans.com/snap/v1/transactions",
    );
  });

  it("gagal bersih saat gateway menolak atau jaringan putus", async () => {
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 401 }));
    expect(
      await createCheckout({ provider: "midtrans", serverKey: "k", isProduction: false }, order),
    ).toEqual({ ok: false, error: "gateway_rejected" });

    fetchMock.mockRejectedValueOnce(new Error("ECONNRESET"));
    expect(
      await createCheckout({ provider: "midtrans", serverKey: "k", isProduction: false }, order),
    ).toEqual({ ok: false, error: "gateway_unreachable" });
  });

  it("menolak redirect_url non-https dari gateway", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ token: "t", redirect_url: "javascript:alert(1)" }), {
        status: 201,
      }),
    );
    expect(
      await createCheckout({ provider: "midtrans", serverKey: "k", isProduction: false }, order),
    ).toEqual({ ok: false, error: "gateway_invalid_response" });
  });

  it("fake: mengarahkan ke halaman selesai tanpa panggilan jaringan", async () => {
    const result = await createCheckout({ provider: "fake" }, order);
    expect(result).toEqual({ ok: true, paymentUrl: order.finishUrl });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
