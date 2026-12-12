"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { brand } from "@/config/brand";
import { requireUser } from "@/features/auth/session";
import { serverEnv, resolveAppEnv } from "@/lib/env";
import { createCheckout, type GatewayConfig } from "@/lib/payments/gateway";
import { siteUrl } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

export type CheckoutState = {
  error?: "invalidInput" | "forbidden" | "notAvailable" | "tooManyPending" | "gateway" | "generic";
};

const checkoutSchema = z.object({
  kind: z.enum(["plan", "addon"]),
  key: z.string().min(1).max(40),
  quantity: z.coerce.number().int().min(1).max(10).default(1),
});

function gatewayConfig(): GatewayConfig | null {
  const env = serverEnv();
  if (env.PAYMENT_PROVIDER === "midtrans" && env.MIDTRANS_SERVER_KEY) {
    return {
      provider: "midtrans",
      serverKey: env.MIDTRANS_SERVER_KEY,
      isProduction: env.MIDTRANS_IS_PRODUCTION,
    };
  }
  if (env.PAYMENT_PROVIDER === "fake" && resolveAppEnv() !== "production") {
    return { provider: "fake" };
  }
  return null;
}

/** Tombol beli hanya muncul bila penjualan aktif (gateway terkonfigurasi). */
export async function isCheckoutAvailable(): Promise<boolean> {
  return gatewayConfig() !== null;
}

function mapRpcError(message: string): CheckoutState["error"] {
  if (message.includes("owner_only")) return "forbidden";
  if (message.includes("too_many_pending_orders")) return "tooManyPending";
  if (
    message.includes("plan_not_purchasable") ||
    message.includes("addon_requires_paid_plan") ||
    message.includes("addon_not_found") ||
    message.includes("plan_price_missing")
  ) {
    return "notAvailable";
  }
  if (message.includes("invalid_")) return "invalidInput";
  return "generic";
}

export async function startCheckout(
  weddingId: string,
  _state: CheckoutState,
  formData: FormData,
): Promise<CheckoutState> {
  const returnPath = `/app/w/${weddingId}/pengaturan/paket`;
  await requireUser(returnPath);

  const parsed = checkoutSchema.safeParse({
    kind: formData.get("kind"),
    key: formData.get("key"),
    quantity: formData.get("quantity") ?? 1,
  });
  if (!parsed.success || !z.uuid().safeParse(weddingId).success) return { error: "invalidInput" };

  const config = gatewayConfig();
  if (!config) return { error: "notAvailable" };

  // Harga dan kelayakan ditentukan database; klien hanya memilih jenis dan jumlah.
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("rpc_create_order", {
    p_wedding_id: weddingId,
    p_kind: parsed.data.kind,
    p_key: parsed.data.key,
    p_quantity: parsed.data.quantity,
    p_provider: config.provider,
  });
  if (error) return { error: mapRpcError(error.message) };

  const order = data as { id: string; provider_order_id: string; amount_idr: number };
  const checkout = await createCheckout(config, {
    providerOrderId: order.provider_order_id,
    amountIdr: order.amount_idr,
    itemName: `${parsed.data.kind === "plan" ? "Paket Berbayar" : "Add-on"} ${brand.name}`,
    finishUrl: `${await siteUrl()}${returnPath}`,
  });
  if (!checkout.ok) return { error: "gateway" };

  await createServiceClient().rpc("rpc_set_order_payment_url", {
    p_order_id: order.id,
    p_payment_url: checkout.paymentUrl,
  });
  redirect(checkout.paymentUrl);
}
