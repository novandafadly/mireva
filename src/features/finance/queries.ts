import "server-only";
import { can } from "@/lib/entitlements";
import { assertOk } from "@/lib/supabase/assert-ok";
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
import { fetchAllResult } from "@/lib/supabase/paginate";

export type ContributionDetail = {
  id: string;
  partyId: string;
  partyName: string;
  amount: number;
  notes: string;
  contributedAt: string;
};

export type SavingsDepositView = {
  id: string;
  goalId: string;
  amount: number;
  depositedAt: string;
  notes: string;
};

export type SavingsGoalView = {
  id: string;
  title: string;
  targetAmount: number;
  targetDate: string | null;
  depositedTotal: number;
  deposits: SavingsDepositView[];
};

export type GuestSimulationView = {
  id: string;
  label: string;
  simulatedPax: number;
  projectedTotal: number;
};

export type GiftDetailView = FinanceGift & {
  guestId: string | null;
  guestName: string | null;
  description: string;
};

export type ReportBudgetItemView = {
  categoryName: string;
  name: string;
  effectiveEstimate: number;
};

export type ReportPaymentView = {
  label: string;
  itemName: string;
  amount: number;
  status: string;
  date: string | null;
  partyName: string | null;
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
  contributions: ContributionDetail[];
  items: FinanceBudgetItem[];
  reportBudgetItems: ReportBudgetItemView[];
  reportPayments: ReportPaymentView[];
  shares: FinanceShare[];
  cashflow: MonthlyCashflowRow[];
  simulations: GuestSimulationView[];
  savingsGoals: SavingsGoalView[];
  gifts: GiftDetailView[];
  guests: { id: string; name: string }[];
  giftRecap: GiftRecapSummary;
};

export async function getAdvancedFinanceData(
  weddingId: string,
): Promise<AdvancedFinanceData | null> {
  const supabase = await createClient();
  const { data: wedding, error: weddingError } = await supabase
    .from("weddings")
    .select("id, display_name, guest_estimate, limits")
    .eq("id", weddingId)
    .maybeSingle();
  assertOk({ error: weddingError }, "data wedding");

  if (!wedding) return null;

  const { limits } = wedding;
  const hasAdvancedFinance = can({ limits }, "finance.advanced");

  const [catsRes, itemsRes, paymentsRes, rsvpsRes, giftsRes, guestsRes] = await Promise.all([
    supabase.from("budget_categories").select("id, name").eq("wedding_id", weddingId),
    fetchAllResult((from, to) =>
      supabase
        .from("budget_items")
        .select(
          "id, category_id, name, pricing_mode, estimated_amount, unit_price, pax_basis, pax_manual",
        )
        .eq("wedding_id", weddingId)
        .order("sort_order", { ascending: true })
        .order("id")
        .range(from, to),
    ),
    fetchAllResult((from, to) =>
      supabase
        .from("payments")
        .select("id, budget_item_id, label, amount, status, due_date, paid_at, paid_by_party_id")
        .eq("wedding_id", weddingId)
        .order("due_date", { ascending: true, nullsFirst: false })
        .order("id")
        .range(from, to),
    ),
    fetchAllResult((from, to) =>
      supabase
        .from("rsvps")
        .select("guest_id, pax_count")
        .eq("wedding_id", weddingId)
        .eq("status", "attending")
        .order("id")
        .range(from, to),
    ),
    fetchAllResult((from, to) =>
      supabase
        .from("gifts")
        .select("id, guest_id, kind, amount, label, description, source, guests (name)")
        .eq("wedding_id", weddingId)
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    // Kosong bila kolaborator tak punya izin guests:view (RLS).
    fetchAllResult((from, to) =>
      supabase
        .from("guests")
        .select("id, name")
        .eq("wedding_id", weddingId)
        .order("name")
        .range(from, to),
    ),
  ]);

  assertOk(catsRes, "kategori anggaran");
  assertOk(itemsRes, "item anggaran");
  assertOk(paymentsRes, "pembayaran");
  assertOk(rsvpsRes, "RSVP");
  assertOk(giftsRes, "hadiah");
  assertOk(guestsRes, "daftar tamu");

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
  const itemNameMap = new Map(items.map((item) => [item.id, item.name]));

  const payments: FinancePayment[] = (paymentsRes.data ?? []).map((p) => ({
    id: p.id,
    amount: p.amount,
    status: p.status as FinancePayment["status"],
    dueDate: p.due_date,
    paidAt: p.paid_at,
    paidByPartyId: p.paid_by_party_id,
  }));

  const gifts: GiftDetailView[] = (giftsRes.data ?? []).map((g) => {
    const guestRow = Array.isArray(g.guests) ? g.guests[0] : g.guests;
    return {
      id: g.id,
      guestId: (g.guest_id as string | null) ?? null,
      guestName: (guestRow as { name?: string } | null)?.name ?? null,
      kind: g.kind as FinanceGift["kind"],
      amount: g.amount,
      label: g.label,
      description: (g.description as string) ?? "",
      source: g.source as FinanceGift["source"],
    };
  });

  const reportBudgetItems: ReportBudgetItemView[] = items.map((item) => ({
    categoryName: item.categoryName,
    name: item.name,
    effectiveEstimate: resolveEffectiveEstimate(item, {
      guestEstimate: wedding.guest_estimate,
      rsvpAttendingPax,
    }),
  }));

  const totalEstimate = reportBudgetItems.reduce((sum, item) => sum + item.effectiveEstimate, 0);
  const totalPaid = payments
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + p.amount, 0);

  let parties: FinanceParty[] = [];
  let shares: FinanceShare[] = [];
  let contributions: FinanceContribution[] = [];
  let contributionDetails: ContributionDetail[] = [];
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
        .select("id, party_id, amount, notes, contributed_at")
        .eq("wedding_id", weddingId)
        .order("contributed_at", { ascending: false }),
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
      supabase
        .from("savings_deposits")
        .select("id, goal_id, amount, deposited_at, notes")
        .eq("wedding_id", weddingId)
        .order("deposited_at", { ascending: false }),
    ]);
    assertOk(partiesRes, "pihak keuangan");
    assertOk(sharesRes, "pembagian biaya");
    assertOk(contribRes, "kontribusi");
    assertOk(simRes, "simulasi tamu");
    assertOk(goalsRes, "target tabungan");
    assertOk(depositsRes, "setoran tabungan");

    parties = (partiesRes.data ?? []).map((p) => ({ id: p.id, name: p.name, role: p.role }));
    const partyNameMap = new Map(parties.map((p) => [p.id, p.name]));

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
    contributionDetails = (contribRes.data ?? []).map((c) => ({
      id: c.id,
      partyId: c.party_id,
      partyName: partyNameMap.get(c.party_id) ?? "Pihak",
      amount: c.amount,
      notes: (c.notes as string) ?? "",
      contributedAt: c.contributed_at,
    }));
    simulations = (simRes.data ?? []).map((s) => ({
      id: s.id,
      label: s.label,
      simulatedPax: s.simulated_pax,
      projectedTotal: simulateBudgetForPax(items, s.simulated_pax),
    }));

    const depositsByGoal = new Map<string, SavingsDepositView[]>();
    for (const d of depositsRes.data ?? []) {
      const list = depositsByGoal.get(d.goal_id) ?? [];
      list.push({
        id: d.id,
        goalId: d.goal_id,
        amount: d.amount,
        depositedAt: d.deposited_at,
        notes: (d.notes as string) ?? "",
      });
      depositsByGoal.set(d.goal_id, list);
    }
    savingsGoals = (goalsRes.data ?? []).map((g) => {
      const deposits = depositsByGoal.get(g.id) ?? [];
      return {
        id: g.id,
        title: g.title,
        targetAmount: g.target_amount,
        targetDate: g.target_date,
        depositedTotal: deposits.reduce((sum, d) => sum + d.amount, 0),
        deposits,
      };
    });
  }

  const partyNameMap = new Map(parties.map((p) => [p.id, p.name]));
  const reportPayments: ReportPaymentView[] = (paymentsRes.data ?? []).map((p) => ({
    label: p.label,
    itemName: itemNameMap.get(p.budget_item_id) ?? "Pos",
    amount: p.amount,
    status: p.status,
    date: p.paid_at ?? p.due_date ?? null,
    partyName: p.paid_by_party_id ? (partyNameMap.get(p.paid_by_party_id) ?? null) : null,
  }));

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
    contributions: contributionDetails,
    items,
    reportBudgetItems,
    reportPayments,
    shares,
    cashflow: computeMonthlyCashflow(payments),
    simulations,
    savingsGoals,
    gifts,
    guests: (guestsRes.data ?? []).map((g) => ({ id: g.id as string, name: g.name as string })),
    giftRecap: computeGiftRecap(gifts, totalPaid),
  };
}
