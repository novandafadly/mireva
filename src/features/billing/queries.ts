import "server-only";
import { currentWibMonth } from "@/lib/ai/receipt";
import { assertOk } from "@/lib/supabase/assert-ok";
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

export type AddonOption = {
  key: string;
  name: string;
  priceIdr: number;
  limitKey: string;
  increment: number;
};

export type BillingUsage = {
  guests: number;
  sessions: number;
  members: number;
  albumPhotos: number;
  albumStorageMb: number;
  aiTokensUsed: number;
  monthWib: string;
};

/** RLS: hanya owner wedding yang melihat tagihan. */
export async function listOrders(weddingId: string): Promise<OrderRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("id, kind, addon_key, quantity, amount_idr, status, payment_url, created_at")
    .eq("wedding_id", weddingId)
    .order("created_at", { ascending: false })
    .limit(20);
  assertOk({ error }, "tagihan");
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
  const { data, error } = await supabase
    .from("addon_catalog")
    .select("key, name, price_idr, limit_key, increment")
    .eq("is_active", true)
    .order("price_idr");
  assertOk({ error }, "katalog add-on");
  return (data ?? []).map((row) => ({
    key: row.key,
    name: row.name,
    priceIdr: row.price_idr,
    limitKey: row.limit_key,
    increment: Number(row.increment),
  }));
}

export async function getPaidPlanPrice(): Promise<number | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("plans").select("price_idr").eq("key", "paid").maybeSingle();
  return data?.price_idr ?? null;
}

/** Hitung pemakaian aktual wedding di bawah sesi RLS pengguna. */
export async function getBillingUsage(weddingId: string): Promise<BillingUsage> {
  const supabase = await createClient();
  const monthWib = currentWibMonth();
  const [guestsRes, sessionsRes, membersRes, albumRes, aiRes] = await Promise.all([
    supabase
      .from("guests")
      .select("id", { count: "exact", head: true })
      .eq("wedding_id", weddingId),
    supabase
      .from("event_sessions")
      .select("id", { count: "exact", head: true })
      .eq("wedding_id", weddingId),
    supabase
      .from("wedding_members")
      .select("id", { count: "exact", head: true })
      .eq("wedding_id", weddingId),
    supabase
      .from("album_photos")
      .select("size_bytes")
      .eq("wedding_id", weddingId)
      .neq("status", "rejected"),
    supabase
      .from("ai_usage")
      .select("tokens_used")
      .eq("wedding_id", weddingId)
      .eq("month_wib", monthWib),
  ]);

  assertOk(guestsRes, "pemakaian tamu");
  assertOk(sessionsRes, "pemakaian sesi");
  assertOk(membersRes, "pemakaian anggota");
  assertOk(albumRes, "pemakaian album");
  assertOk(aiRes, "pemakaian AI");

  const albumRows = albumRes.data ?? [];
  const totalBytes = albumRows.reduce((sum, row) => sum + Number(row.size_bytes ?? 0), 0);
  const aiTokensUsed = (aiRes.data ?? []).reduce(
    (sum, row) => sum + Number(row.tokens_used ?? 0),
    0,
  );

  return {
    guests: guestsRes.count ?? 0,
    sessions: sessionsRes.count ?? 0,
    members: membersRes.count ?? 0,
    albumPhotos: albumRows.length,
    albumStorageMb: Math.round((totalBytes / (1024 * 1024)) * 10) / 10,
    aiTokensUsed,
    monthWib,
  };
}
