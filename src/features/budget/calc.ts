import { percentUsed, sumRupiah } from "@/lib/money";

/**
 * Perhitungan anggaran (SPEC 4.1, "Rumus"). Semua nominal Rupiah integer.
 *
 * - Estimasi  = jumlah estimasi item; item per orang = harga satuan × jumlah orang.
 * - Realisasi = pembayaran berstatus lunas.
 * - Terikat   = pembayaran terjadwal + lunas.
 * - Over budget bila terikat > estimasi (item, kategori) atau > total anggaran.
 */

export type BudgetItemRow = {
  id: string;
  categoryId: string;
  name: string;
  pricingMode: "fixed" | "per_pax";
  estimatedAmount: number;
  unitPrice: number | null;
  paxBasis: "guest_estimate" | "rsvp" | "manual" | null;
  paxManual: number | null;
};

export type PaymentRow = {
  id: string;
  budgetItemId: string;
  amount: number;
  status: "scheduled" | "paid" | "cancelled";
};

export type Amounts = {
  estimate: number;
  realized: number;
  committed: number;
  /** Null bila estimasi nol. */
  percentUsed: number | null;
  over: boolean;
  overBy: number;
};

export type ItemSummary = BudgetItemRow & Amounts;
export type CategorySummary = { id: string; name: string; items: ItemSummary[] } & Amounts;

export type BudgetSummary = {
  categories: CategorySummary[];
  totals: Amounts & {
    totalBudget: number;
    /** Selisih bila jumlah estimasi melebihi total anggaran. */
    planOverBy: number;
  };
};

/**
 * Jumlah orang yang dipakai item per orang. Basis RSVP memakai total tamu hadir nyata dari RSVP
 * begitu ada yang hadir; sebelum itu memakai perkiraan tamu agar estimasi tidak jatuh ke nol.
 */
export function effectivePax(
  item: BudgetItemRow,
  guestEstimate: number,
  rsvpAttendingPax = 0,
): number {
  if (item.paxBasis === "manual") return item.paxManual ?? 0;
  if (item.paxBasis === "rsvp" && rsvpAttendingPax > 0) return rsvpAttendingPax;
  return guestEstimate;
}

/** Estimasi satu item. */
export function itemEstimate(
  item: BudgetItemRow,
  guestEstimate: number,
  rsvpAttendingPax = 0,
): number {
  if (item.pricingMode === "fixed") return item.estimatedAmount;
  return (item.unitPrice ?? 0) * effectivePax(item, guestEstimate, rsvpAttendingPax);
}

function amounts(estimate: number, realized: number, committed: number, limit = estimate): Amounts {
  const overBy = Math.max(0, committed - limit);
  return {
    estimate,
    realized,
    committed,
    percentUsed: percentUsed(realized, estimate),
    over: overBy > 0,
    overBy,
  };
}

export function summarizeBudget(input: {
  categories: readonly { id: string; name: string }[];
  items: readonly BudgetItemRow[];
  payments: readonly PaymentRow[];
  totalBudget: number;
  guestEstimate: number;
  /** Total tamu hadir dari RSVP; 0 bila belum ada. */
  rsvpAttendingPax?: number;
}): BudgetSummary {
  const paid = new Map<string, number>();
  const committed = new Map<string, number>();
  for (const payment of input.payments) {
    if (payment.status === "cancelled") continue;
    committed.set(
      payment.budgetItemId,
      (committed.get(payment.budgetItemId) ?? 0) + payment.amount,
    );
    if (payment.status === "paid") {
      paid.set(payment.budgetItemId, (paid.get(payment.budgetItemId) ?? 0) + payment.amount);
    }
  }

  const categories = input.categories.map((category) => {
    const items = input.items
      .filter((item) => item.categoryId === category.id)
      .map((item) => ({
        ...item,
        ...amounts(
          itemEstimate(item, input.guestEstimate, input.rsvpAttendingPax ?? 0),
          paid.get(item.id) ?? 0,
          committed.get(item.id) ?? 0,
        ),
      }));
    return {
      id: category.id,
      name: category.name,
      items,
      ...amounts(
        sumRupiah(items.map((item) => item.estimate)),
        sumRupiah(items.map((item) => item.realized)),
        sumRupiah(items.map((item) => item.committed)),
      ),
    };
  });

  const estimate = sumRupiah(categories.map((category) => category.estimate));
  const realized = sumRupiah(categories.map((category) => category.realized));
  const totalCommitted = sumRupiah(categories.map((category) => category.committed));
  const hasTotal = input.totalBudget > 0;

  return {
    categories,
    totals: {
      // Tanpa total anggaran, tidak ada batas untuk dilampaui.
      ...amounts(estimate, realized, totalCommitted, hasTotal ? input.totalBudget : totalCommitted),
      totalBudget: input.totalBudget,
      planOverBy: hasTotal ? Math.max(0, estimate - input.totalBudget) : 0,
    },
  };
}

export type DuePayment<T> = T & { overdue: boolean };

/**
 * Pembayaran terjadwal dari jatuh tempo terdekat. Yang tanpa jatuh tempo di
 * akhir. `today` adalah tanggal di zona wedding.
 */
export function upcomingPayments<T extends PaymentRow & { dueDate: string | null }>(
  payments: readonly T[],
  today: string,
  max = 5,
): DuePayment<T>[] {
  return payments
    .filter((payment) => payment.status === "scheduled")
    .sort((a, b) => (a.dueDate ?? "9999-99-99").localeCompare(b.dueDate ?? "9999-99-99"))
    .slice(0, max)
    .map((payment) => ({
      ...payment,
      overdue: payment.dueDate !== null && payment.dueDate < today,
    }));
}
