import "server-only";
import { createClient } from "@/lib/supabase/server";

export type OrderRow = {
  id: string;
  kind: "plan" | "addon";
  addonKey: string | null;
  quantity: number;
  amountIdr: number;
  status: "pending" | "paid" | "failed" | "expired" | "cancelled" | "refunded";
  paymentUrl: string | null;
  createdAt: string;
};

export type AddonOption = { key: string; name: string; priceIdr: number };

/** RLS: hanya owner wedding yang melihat tagihan. */
export async function listOrders(weddingId: string): Promise<OrderRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("orders")
    .select("id, kind, addon_key, quantity, amount_idr, status, payment_url, created_at")
    .eq("wedding_id", weddingId)
    .order("created_at", { ascending: false })
    .limit(20);
  return (data ?? []).map((row) => ({
    id: row.id,
    kind: row.kind as OrderRow["kind"],
    addonKey: row.addon_key,
    quantity: row.quantity,
    amountIdr: row.amount_idr,
    status: row.status as OrderRow["status"],
    paymentUrl: row.payment_url,
    createdAt: row.created_at,
  }));
}

export async function listAddonOptions(): Promise<AddonOption[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("addon_catalog")
    .select("key, name, price_idr")
    .eq("is_active", true)
    .order("price_idr");
  return (data ?? []).map((row) => ({ key: row.key, name: row.name, priceIdr: row.price_idr }));
}

export async function getPaidPlanPrice(): Promise<number | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("plans").select("price_idr").eq("key", "paid").maybeSingle();
  return data?.price_idr ?? null;
}
