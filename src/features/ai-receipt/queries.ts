import "server-only";
import { currentWibMonth, type ReceiptProposal } from "@/lib/ai/receipt";
import { limit } from "@/lib/entitlements";
import { createClient } from "@/lib/supabase/server";

export type ReceiptScanRecord = {
  id: string;
  status: "pending" | "extracted" | "confirmed" | "discarded" | "failed";
  provider: string;
  proposal: Partial<ReceiptProposal>;
  confirmedPaymentId: string | null;
  inputTokens: number;
  outputTokens: number;
  createdAt: string;
};

export type ReceiptScannerPageData = {
  monthlyQuota: number;
  usedThisMonth: number;
  monthWib: string;
  budgetItems: Array<{ id: string; name: string }>;
  scans: ReceiptScanRecord[];
};

export async function getReceiptScannerData(
  weddingId: string,
): Promise<ReceiptScannerPageData | null> {
  const supabase = await createClient();
  const monthWib = currentWibMonth();

  const [weddingRes, usageRes, itemsRes, scansRes] = await Promise.all([
    supabase.from("weddings").select("id, limits").eq("id", weddingId).maybeSingle(),
    supabase
      .from("ai_usage")
      .select("tokens_used")
      .eq("wedding_id", weddingId)
      .eq("month_wib", monthWib),
    supabase
      .from("budget_items")
      .select("id, name")
      .eq("wedding_id", weddingId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("receipt_scans")
      .select(
        "id, status, provider, extracted_json, confirmed_payment_id, input_tokens, output_tokens, created_at",
      )
      .eq("wedding_id", weddingId)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  if (!weddingRes.data) return null;
  const { limits } = weddingRes.data;
  const monthlyQuota = limit({ limits }, "ai.monthly_tokens");
  const usedThisMonth = (usageRes.data ?? []).reduce((sum, row) => sum + row.tokens_used, 0);

  return {
    monthlyQuota,
    usedThisMonth,
    monthWib,
    budgetItems: (itemsRes.data ?? []).map((i) => ({ id: i.id, name: i.name })),
    scans: (scansRes.data ?? []).map((s) => ({
      id: s.id,
      status: s.status as ReceiptScanRecord["status"],
      provider: s.provider,
      proposal: (s.extracted_json ?? {}) as Partial<ReceiptProposal>,
      confirmedPaymentId: s.confirmed_payment_id,
      inputTokens: s.input_tokens,
      outputTokens: s.output_tokens,
      createdAt: s.created_at,
    })),
  };
}
