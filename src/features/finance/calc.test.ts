import { describe, expect, it } from "vitest";
import { itemEstimate } from "@/features/budget/calc";
import { allocateByBasisPoints } from "@/lib/money";
import {
  computeGiftRecap,
  computeMonthlyCashflow,
  computePartyBalances,
  hasDoubleCountRisk,
  resolveEffectiveEstimate,
  simulateBudgetForPax,
} from "./calc";

describe("keuangan lanjutan: properti basis poin & perhitungan", () => {
  it("properti: jumlah hasil allocateByBasisPoints selalu tepat sama dengan total (tanpa float)", () => {
    const splits: number[][] = [
      [5000, 5000],
      [3333, 3333, 3334],
      [1, 1, 9998],
      [2500, 2500, 2500, 2500],
      [7000, 1500, 1500],
    ];
    for (let total = 0; total <= 500; total += 13) {
      for (const split of splits) {
        const parts = allocateByBasisPoints(total, split);
        const sum = parts.reduce((a, b) => a + b, 0);
        expect(sum).toBe(total);
        for (const p of parts) {
          expect(Number.isSafeInteger(p)).toBe(true);
          expect(p).toBeGreaterThanOrEqual(0);
        }
      }
    }

    // Nominal besar (Rp 999.999.999) dibagi 3 pihak secara ganjil
    const big = allocateByBasisPoints(999_999_999, [3333, 3333, 3334]);
    expect(big.reduce((a, b) => a + b, 0)).toBe(999_999_999);
  });

  it("menghitung saldo pihak, simulasi pax, arus kas bulanan, dan biaya bersih amplop/kado", () => {
    const balances = computePartyBalances({
      parties: [
        { id: "p1", name: "Keluarga A", role: "bride_family" },
        { id: "p2", name: "Keluarga B", role: "groom_family" },
      ],
      items: [
        {
          id: "i1",
          name: "Katering",
          categoryName: "Katering",
          pricingMode: "per_pax",
          estimatedAmount: 0,
          unitPrice: 200_000,
          paxBasis: "rsvp",
          paxManual: null,
        },
      ],
      shares: [
        { budgetItemId: "i1", partyId: "p1", shareBps: 6000 },
        { budgetItemId: "i1", partyId: "p2", shareBps: 4000 },
      ],
      payments: [
        {
          id: "pay1",
          amount: 10_000_000,
          status: "paid",
          dueDate: "2027-01-10",
          paidAt: "2027-01-05",
          paidByPartyId: "p1",
        },
        {
          id: "pay2",
          amount: 15_000_000,
          status: "scheduled",
          dueDate: "2027-02-10",
          paidAt: null,
          paidByPartyId: null,
        },
      ],
      contributions: [{ id: "c1", partyId: "p2", amount: 8_000_000, contributedAt: "2027-01-01" }],
      guestEstimate: 300,
      rsvpAttendingPax: 100,
    });

    // Estimasi efektif RSVP 100 * 200k = 20jt -> p1 12jt, p2 8jt
    expect(balances[0]).toMatchObject({
      allocatedEstimate: 12_000_000,
      paidDirectly: 10_000_000,
      netBalance: -2_000_000,
    });
    expect(balances[1]).toMatchObject({
      allocatedEstimate: 8_000_000,
      contributed: 8_000_000,
      netBalance: 0,
    });

    expect(
      simulateBudgetForPax(
        [
          {
            id: "i1",
            name: "Katering",
            categoryName: "Katering",
            pricingMode: "per_pax",
            estimatedAmount: 0,
            unitPrice: 200_000,
            paxBasis: "rsvp",
            paxManual: null,
          },
          {
            id: "i2",
            name: "Gedung",
            categoryName: "Venue",
            pricingMode: "fixed",
            estimatedAmount: 30_000_000,
            unitPrice: null,
            paxBasis: null,
            paxManual: null,
          },
        ],
        250,
      ),
    ).toBe(80_000_000);

    const cashflow = computeMonthlyCashflow([
      {
        id: "1",
        amount: 10_000_000,
        status: "paid",
        dueDate: "2027-01-10",
        paidAt: "2027-01-05",
        paidByPartyId: null,
      },
      {
        id: "2",
        amount: 15_000_000,
        status: "scheduled",
        dueDate: "2027-02-10",
        paidAt: null,
        paidByPartyId: null,
      },
    ]);
    expect(cashflow).toEqual([
      { month: "2027-01", scheduledAmount: 0, paidAmount: 10_000_000 },
      { month: "2027-02", scheduledAmount: 15_000_000, paidAmount: 0 },
    ]);

    const recap = computeGiftRecap(
      [
        { id: "g1", kind: "envelope_cash", amount: 25_000_000, label: "Amplop", source: "checkin" },
        {
          id: "g2",
          kind: "envelope_digital",
          amount: 10_000_000,
          label: "Transfer",
          source: "registry",
        },
        { id: "g3", kind: "gift_item", amount: 2_000_000, label: "Kopi", source: "registry" },
      ],
      100_000_000,
    );
    expect(recap.totalMonetaryGifts).toBe(35_000_000);
    expect(recap.itemCount).toBe(1);
    expect(recap.netWeddingCost).toBe(65_000_000);
  });
});

describe("estimasi efektif item basis RSVP", () => {
  const item = {
    id: "i1",
    name: "Katering",
    categoryName: "Katering",
    pricingMode: "per_pax" as const,
    estimatedAmount: 0,
    unitPrice: 200_000,
    paxBasis: "rsvp" as const,
    paxManual: null,
  };

  it("memakai perkiraan tamu selama belum ada RSVP hadir, bukan Rp0", () => {
    expect(resolveEffectiveEstimate(item, { guestEstimate: 300, rsvpAttendingPax: 0 })).toBe(
      60_000_000,
    );
  });

  it("memakai jumlah hadir nyata begitu ada RSVP", () => {
    expect(resolveEffectiveEstimate(item, { guestEstimate: 300, rsvpAttendingPax: 120 })).toBe(
      24_000_000,
    );
  });

  it("sama persis dengan rumus halaman anggaran", () => {
    for (const pax of [0, 50, 400]) {
      expect(resolveEffectiveEstimate(item, { guestEstimate: 300, rsvpAttendingPax: pax })).toBe(
        itemEstimate({ ...item, categoryId: "c" }, 300, pax),
      );
    }
  });

  it("peringatan hitung ganda hanya bila ada pembayaran langsung dan kontribusi", () => {
    expect(hasDoubleCountRisk({ paidDirectly: 1, contributed: 1 })).toBe(true);
    expect(hasDoubleCountRisk({ paidDirectly: 0, contributed: 1 })).toBe(false);
    expect(hasDoubleCountRisk({ paidDirectly: 1, contributed: 0 })).toBe(false);
  });
});
