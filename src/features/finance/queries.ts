import "server-only";
import { can } from "@/lib/entitlements";
import { createClient } from "@/lib/supabase/server";
import {
  computeGiftRecap,
  computeMonthlyCashflow,
  computePartyBalances,
  resolveEffectiveEstimate,
  simulateBudgetForPax,
  type FinanceBudgetItem,
  type FinanceContribution,
  type FinanceGift,
  type FinancePayment,
  type FinanceParty,
  type FinanceShare,
  type GiftRecapSummary,
  type MonthlyCashflowRow,
  type PartyBalanceSummary,
} from "./calc";

export type SavingsGoalView = {
  id: string;
  title: string;
  targetAmount: number;
  targetDate: string | null;
  depositedTotal: number;
};

export type GuestSimulationView = {
  id: string;
  label: string;
  simulatedPax: number;
  projectedTotal: number;
};

export type AdvancedFinanceData = {
  weddingName: string;
  hasAdvancedFinance: boolean;
  guestEstimate: number;
  rsvpAttendingPax: number;
  totalEstimate: number;
  totalPaid: number;
  parties: FinanceParty[];
  partyBalances: PartyBalanceSummary[];
  items: FinanceBudgetItem[];
  shares: FinanceShare[];
  cashflow: MonthlyCashflowRow[];
  simulations: GuestSimulationView[];
  savingsGoals: SavingsGoalView[];
  gifts: FinanceGift[];
  giftRecap: GiftRecapSummary;
};

export async function getAdvancedFinanceData(
  weddingId: string,
): Promise<AdvancedFinanceData | null> {
  const supabase = await createClient();
  const { data: wedding } = await supabase
    .from("weddings")
    .select("id, display_name, guest_estimate, limits")
    .eq("id", weddingId)
    .maybeSingle();

  if (!wedding) return null;

  const { limits } = wedding;
  const hasAdvancedFinance = can({ limits }, "finance.advanced");

  const [catsRes, itemsRes, paymentsRes, rsvpsRes, giftsRes] = await Promise.all([
    supabase.from("budget_categories").select("id, name").eq("wedding_id", weddingId),
    supabase
      .from("budget_items")
      .select(
        "id, category_id, name, pricing_mode, estimated_amount, unit_price, pax_basis, pax_manual",
      )
      .eq("wedding_id", weddingId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("payments")
      .select("id, amount, status, due_date, paid_at, paid_by_party_id")
      .eq("wedding_id", weddingId),
    supabase
      .from("rsvps")
      .select("guest_id, pax_count")
      .eq("wedding_id", weddingId)
      .eq("status", "attending"),
    supabase
      .from("gifts")
      .select("id, kind, amount, label, source")
      .eq("wedding_id", weddingId)
      .order("created_at", { ascending: false }),
  ]);

  const catName = new Map<string, string>();
  for (const c of catsRes.data ?? []) catName.set(c.id, c.name);

  // Max attending pax per guest across sessions
  const maxPaxByGuest = new Map<string, number>();
  for (const r of rsvpsRes.data ?? []) {
    maxPaxByGuest.set(r.guest_id, Math.max(maxPaxByGuest.get(r.guest_id) ?? 0, r.pax_count));
  }
  const rsvpAttendingPax = [...maxPaxByGuest.values()].reduce((a, b) => a + b, 0);

  const items: FinanceBudgetItem[] = (itemsRes.data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    categoryName: catName.get(row.category_id) ?? "Lainnya",
    pricingMode: row.pricing_mode as "fixed" | "per_pax",
    estimatedAmount: row.estimated_amount,
    unitPrice: row.unit_price,
    paxBasis: row.pax_basis as FinanceBudgetItem["paxBasis"],
    paxManual: row.pax_manual,
  }));

  const payments: FinancePayment[] = (paymentsRes.data ?? []).map((p) => ({
    id: p.id,
    amount: p.amount,
    status: p.status as FinancePayment["status"],
    dueDate: p.due_date,
    paidAt: p.paid_at,
    paidByPartyId: p.paid_by_party_id,
  }));

  const gifts: FinanceGift[] = (giftsRes.data ?? []).map((g) => ({
    id: g.id,
    kind: g.kind as FinanceGift["kind"],
    amount: g.amount,
    label: g.label,
    source: g.source as FinanceGift["source"],
  }));

  const totalEstimate = items.reduce(
    (sum, item) =>
      sum +
      resolveEffectiveEstimate(item, {
        guestEstimate: wedding.guest_estimate,
        rsvpAttendingPax,
      }),
    0,
  );
  const totalPaid = payments
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + p.amount, 0);

  let parties: FinanceParty[] = [];
  let shares: FinanceShare[] = [];
  let contributions: FinanceContribution[] = [];
  let simulations: GuestSimulationView[] = [];
  let savingsGoals: SavingsGoalView[] = [];

  if (hasAdvancedFinance) {
    const [partiesRes, sharesRes, contribRes, simRes, goalsRes, depositsRes] = await Promise.all([
      supabase
        .from("parties")
        .select("id, name, role")
        .eq("wedding_id", weddingId)
        .order("created_at"),
      supabase
        .from("budget_item_shares")
        .select("budget_item_id, party_id, share_bps")
        .eq("wedding_id", weddingId),
      supabase
        .from("contributions")
        .select("id, party_id, amount, contributed_at")
        .eq("wedding_id", weddingId),
      supabase
        .from("guest_simulations")
        .select("id, label, simulated_pax")
        .eq("wedding_id", weddingId)
        .order("simulated_pax", { ascending: true }),
      supabase
        .from("savings_goals")
        .select("id, title, target_amount, target_date")
        .eq("wedding_id", weddingId)
        .order("created_at"),
      supabase.from("savings_deposits").select("goal_id, amount").eq("wedding_id", weddingId),
    ]);

    parties = (partiesRes.data ?? []).map((p) => ({ id: p.id, name: p.name, role: p.role }));
    shares = (sharesRes.data ?? []).map((s) => ({
      budgetItemId: s.budget_item_id,
      partyId: s.party_id,
      shareBps: s.share_bps,
    }));
    contributions = (contribRes.data ?? []).map((c) => ({
      id: c.id,
      partyId: c.party_id,
      amount: c.amount,
      contributedAt: c.contributed_at,
    }));
    simulations = (simRes.data ?? []).map((s) => ({
      id: s.id,
      label: s.label,
      simulatedPax: s.simulated_pax,
      projectedTotal: simulateBudgetForPax(items, s.simulated_pax),
    }));

    const depositSumByGoal = new Map<string, number>();
    for (const d of depositsRes.data ?? []) {
      depositSumByGoal.set(d.goal_id, (depositSumByGoal.get(d.goal_id) ?? 0) + d.amount);
    }
    savingsGoals = (goalsRes.data ?? []).map((g) => ({
      id: g.id,
      title: g.title,
      targetAmount: g.target_amount,
      targetDate: g.target_date,
      depositedTotal: depositSumByGoal.get(g.id) ?? 0,
    }));
  }

  return {
    weddingName: wedding.display_name,
    hasAdvancedFinance,
    guestEstimate: wedding.guest_estimate,
    rsvpAttendingPax,
    totalEstimate,
    totalPaid,
    parties,
    partyBalances: computePartyBalances({
      parties,
      items,
      shares,
      payments,
      contributions,
      guestEstimate: wedding.guest_estimate,
      rsvpAttendingPax,
    }),
    items,
    shares,
    cashflow: computeMonthlyCashflow(payments),
    simulations,
    savingsGoals,
    gifts,
    giftRecap: computeGiftRecap(gifts, totalPaid),
  };
}
