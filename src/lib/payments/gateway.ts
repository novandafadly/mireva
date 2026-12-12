export type GatewayConfig =
  { provider: "midtrans"; serverKey: string; isProduction: boolean } | { provider: "fake" };

export type CheckoutOrder = {
  providerOrderId: string;
  amountIdr: number;
  itemName: string;
  /** Halaman tujuan setelah pembeli selesai (bukan bukti bayar; bukti = webhook). */
  finishUrl: string;
};

export type CheckoutResult =
  | { ok: true; paymentUrl: string }
  | { ok: false; error: "gateway_rejected" | "gateway_unreachable" | "gateway_invalid_response" };

const SNAP_SANDBOX = "https://app.sandbox.midtrans.com/snap/v1/transactions";
const SNAP_PRODUCTION = "https://app.midtrans.com/snap/v1/transactions";
const TIMEOUT_MS = 10_000;

/**
 * Membuat sesi pembayaran. Hanya order id, nominal, dan nama barang yang dikirim ke
 * gateway; tidak ada data pribadi pengguna. QRIS, GoPay, dan Virtual Account saja
 * (kartu kredit butuh proses tambahan; DG-07).
 */
export async function createCheckout(
  config: GatewayConfig,
  order: CheckoutOrder,
): Promise<CheckoutResult> {
  if (config.provider === "fake") return { ok: true, paymentUrl: order.finishUrl };

  let response: Response;
  try {
    response = await fetch(config.isProduction ? SNAP_PRODUCTION : SNAP_SANDBOX, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Basic ${Buffer.from(`${config.serverKey}:`).toString("base64")}`,
      },
      body: JSON.stringify({
        transaction_details: { order_id: order.providerOrderId, gross_amount: order.amountIdr },
        item_details: [
          {
            id: order.providerOrderId,
            price: order.amountIdr,
            quantity: 1,
            name: order.itemName.slice(0, 50),
          },
        ],
        enabled_payments: ["qris", "gopay", "bca_va", "bni_va", "bri_va", "permata_va", "other_va"],
        callbacks: { finish: order.finishUrl },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    return { ok: false, error: "gateway_unreachable" };
  }

  if (!response.ok) return { ok: false, error: "gateway_rejected" };

  try {
    const data = (await response.json()) as { redirect_url?: unknown };
    const url = typeof data.redirect_url === "string" ? new URL(data.redirect_url) : null;
    if (!url || url.protocol !== "https:") return { ok: false, error: "gateway_invalid_response" };
    return { ok: true, paymentUrl: url.toString() };
  } catch {
    return { ok: false, error: "gateway_invalid_response" };
  }
}
