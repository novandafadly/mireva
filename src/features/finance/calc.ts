import { allocateByBasisPoints } from "@/lib/money";
import { itemEstimate } from "@/features/budget/calc";

export type FinanceParty = {
  id: string;
  name: string;
  role: string;
};

export type FinanceBudgetItem = {
  id: string;
  name: string;
  categoryName: string;
  pricingMode: "fixed" | "per_pax";
  estimatedAmount: number;
  unitPrice: number | null;
  paxBasis: "guest_estimate" | "rsvp" | "manual" | null;
  paxManual: number | null;
};

export type FinanceShare = {
  budgetItemId: string;
  partyId: string;
  shareBps: number;
};

export type FinancePayment = {
  id: string;
  amount: number;
  status: "scheduled" | "paid" | "cancelled";
  dueDate: string | null;
  paidAt: string | null;
  paidByPartyId: string | null;
};

export type FinanceContribution = {
  id: string;
  partyId: string;
  amount: number;
  contributedAt: string;
};

export type FinanceGift = {
  id: string;
  kind: "envelope_cash" | "envelope_digital" | "gift_item";
  amount: number | null;
  label: string;
  source: "checkin" | "manual" | "registry";
};

export type PartyBalanceSummary = {
  partyId: string;
  name: string;
  role: string;
  allocatedEstimate: number;
  paidDirectly: number;
  contributed: number;
  totalFunded: number;
  netBalance: number;
};

export type MonthlyCashflowRow = {
  month: string;
  scheduledAmount: number;
  paidAmount: number;
};

export type GiftRecapSummary = {
  cashTotal: number;
  digitalTotal: number;
  itemCount: number;
  itemEstimatedTotal: number;
  totalMonetaryGifts: number;
  bySource: Record<"checkin" | "manual" | "registry", { count: number; amount: number }>;
  netWeddingCost: number;
};

/**
 * Estimasi efektif satu item. Memakai rumus anggaran yang sama (`itemEstimate`) supaya angka di
 * keuangan lanjutan, XLSX, dan PDF tidak berbeda dari halaman anggaran: item basis RSVP jatuh ke
 * perkiraan tamu selama belum ada RSVP hadir, bukan menjadi Rp0.
 */
export function resolveEffectiveEstimate(
  item: FinanceBudgetItem,
  counts: { guestEstimate: number; rsvpAttendingPax: number },
): number {
  return itemEstimate({ ...item, categoryId: "" }, counts.guestEstimate, counts.rsvpAttendingPax);
}

/** Hitung simulasi total anggaran bila seluruh item per_pax memakai `simulatedPax`. */
export function simulateBudgetForPax(
  items: readonly FinanceBudgetItem[],
  simulatedPax: number,
): number {
  let total = 0;
  for (const item of items) {
    if (item.pricingMode === "fixed") {
      total += item.estimatedAmount;
    } else {
      total += (item.unitPrice ?? 0) * simulatedPax;
    }
  }
  return total;
}

/**
 * Menghitung porsi tanggungan setiap pihak secara deterministik (basis poin 10.000,
 * nol selisih sen / tanpa float) dibandingkan pembayaran langsung + kontribusi.
 */
export function computePartyBalances(input: {
  parties: readonly FinanceParty[];
  items: readonly FinanceBudgetItem[];
  shares: readonly FinanceShare[];
  payments: readonly FinancePayment[];
  contributions: readonly FinanceContribution[];
  guestEstimate: number;
  rsvpAttendingPax: number;
}): PartyBalanceSummary[] {
  const allocated = new Map<string, number>();
  const paid = new Map<string, number>();
  const contributed = new Map<string, number>();

  for (const p of input.parties) {
    allocated.set(p.id, 0);
    paid.set(p.id, 0);
    contributed.set(p.id, 0);
  }

  const sharesByItem = new Map<string, FinanceShare[]>();
  for (const share of input.shares) {
    const list = sharesByItem.get(share.budgetItemId) ?? [];
    list.push(share);
    sharesByItem.set(share.budgetItemId, list);
  }

  for (const item of input.items) {
    const itemShares = sharesByItem.get(item.id);
    if (!itemShares || itemShares.length === 0) continue;
    const sumBps = itemShares.reduce((acc, s) => acc + s.shareBps, 0);
    if (sumBps !== 10_000) continue;

    const effective = resolveEffectiveEstimate(item, {
      guestEstimate: input.guestEstimate,
      rsvpAttendingPax: input.rsvpAttendingPax,
    });
    const parts = allocateByBasisPoints(
      effective,
      itemShares.map((s) => s.shareBps),
    );
    itemShares.forEach((s, idx) => {
      allocated.set(s.partyId, (allocated.get(s.partyId) ?? 0) + (parts[idx] ?? 0));
    });
  }

  for (const payment of input.payments) {
    if (payment.status === "paid" && payment.paidByPartyId) {
      paid.set(payment.paidByPartyId, (paid.get(payment.paidByPartyId) ?? 0) + payment.amount);
    }
  }

  for (const c of input.contributions) {
    contributed.set(c.partyId, (contributed.get(c.partyId) ?? 0) + c.amount);
  }

  return input.parties.map((p) => {
    const allocatedEstimate = allocated.get(p.id) ?? 0;
    const paidDirectly = paid.get(p.id) ?? 0;
    const contrib = contributed.get(p.id) ?? 0;
    const totalFunded = paidDirectly + contrib;
    return {
      partyId: p.id,
      name: p.name,
      role: p.role,
      allocatedEstimate,
      paidDirectly,
      contributed: contrib,
      totalFunded,
      netBalance: totalFunded - allocatedEstimate,
    };
  });
}

/**
 * Pihak yang punya pembayaran langsung sekaligus kontribusi berisiko tercatat dua kali: uang yang
 * sama bisa masuk sebagai kontribusi (transfer ke pasangan) dan lagi sebagai pembayaran yang
 * ditandai dibayar pihak itu. Angka tidak diubah, hanya diberi peringatan.
 */
export function hasDoubleCountRisk(
  party: Pick<PartyBalanceSummary, "paidDirectly" | "contributed">,
): boolean {
  return party.paidDirectly > 0 && party.contributed > 0;
}

/** Kelompokkan arus kas pembayaran per bulan (`YYYY-MM`). */
export function computeMonthlyCashflow(payments: readonly FinancePayment[]): MonthlyCashflowRow[] {
  const byMonth = new Map<string, { scheduledAmount: number; paidAmount: number }>();

  for (const p of payments) {
    if (p.status === "cancelled") continue;
    const dateStr = p.status === "paid" ? (p.paidAt ?? p.dueDate) : p.dueDate;
    if (!dateStr || dateStr.length < 7) continue;
    const month = dateStr.slice(0, 7);
    const cur = byMonth.get(month) ?? { scheduledAmount: 0, paidAmount: 0 };
    if (p.status === "paid") cur.paidAmount += p.amount;
    else cur.scheduledAmount += p.amount;
    byMonth.set(month, cur);
  }

  return [...byMonth.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, values]) => ({ month, ...values }));
}

/**
 * Satu aturan untuk biaya bersih di halaman, PDF, dan Excel. Rupiah tidak boleh negatif: amplop
 * yang melebihi realisasi ditampilkan sebagai "Surplus" dengan nilai positif, bukan angka minus
 * dan bukan dipotong menjadi nol.
 */
export function netCostLine(netWeddingCost: number): {
  label: "Biaya bersih" | "Surplus";
  amount: number;
  isSurplus: boolean;
} {
  return netWeddingCost >= 0
    ? { label: "Biaya bersih", amount: netWeddingCost, isSurplus: false }
    : { label: "Surplus", amount: -netWeddingCost, isSurplus: true };
}

/** Rekap amplop tunai/digital, kado barang, dan biaya bersih pasca-acara. */
export function computeGiftRecap(
  gifts: readonly FinanceGift[],
  totalPaidExpenses: number,
): GiftRecapSummary {
  let cashTotal = 0;
  let digitalTotal = 0;
  let itemCount = 0;
  let itemEstimatedTotal = 0;
  const bySource: GiftRecapSummary["bySource"] = {
    checkin: { count: 0, amount: 0 },
    manual: { count: 0, amount: 0 },
    registry: { count: 0, amount: 0 },
  };

  for (const g of gifts) {
    const amt = g.amount ?? 0;
    bySource[g.source].count += 1;
    bySource[g.source].amount += amt;

    if (g.kind === "envelope_cash") {
      cashTotal += amt;
    } else if (g.kind === "envelope_digital") {
      digitalTotal += amt;
    } else {
      itemCount += 1;
      itemEstimatedTotal += amt;
    }
  }

  const totalMonetaryGifts = cashTotal + digitalTotal;
  return {
    cashTotal,
    digitalTotal,
    itemCount,
    itemEstimatedTotal,
    totalMonetaryGifts,
    bySource,
    netWeddingCost: totalPaidExpenses - totalMonetaryGifts,
  };
}
