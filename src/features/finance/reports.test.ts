import { describe, expect, it } from "vitest";
import { buildFinancialReportPdf, buildFinancialReportXlsx } from "./reports";

const SAMPLE = {
  weddingName: "Rina & Dimas",
  generatedAt: "2026-12-02T00:00:00.000Z",
  totalEstimate: 150_000_000,
  totalPaid: 75_000_000,
  parties: [
    {
      partyId: "p1",
      name: "Keluarga Rina",
      role: "bride_family",
      allocatedEstimate: 90_000_000,
      paidDirectly: 45_000_000,
      contributed: 10_000_000,
      totalFunded: 55_000_000,
      netBalance: -35_000_000,
    },
  ],
  cashflow: [{ month: "2027-01", scheduledAmount: 20_000_000, paidAmount: 55_000_000 }],
  giftRecap: {
    cashTotal: 25_000_000,
    digitalTotal: 10_000_000,
    itemCount: 3,
    itemEstimatedTotal: 5_000_000,
    totalMonetaryGifts: 35_000_000,
    bySource: {
      checkin: { count: 10, amount: 25_000_000 },
      manual: { count: 0, amount: 0 },
      registry: { count: 3, amount: 15_000_000 },
    },
    netWeddingCost: 40_000_000,
  },
};

describe("laporan keuangan Excel & PDF (tanpa Chromium, DG-16)", () => {
  it("menghasilkan workbook .xlsx valid (header ZIP PK)", async () => {
    const bytes = await buildFinancialReportXlsx(SAMPLE);
    expect(bytes[0]).toBe(0x50); // P
    expect(bytes[1]).toBe(0x4b); // K
    expect(bytes.byteLength).toBeGreaterThan(2000);
  });

  it("menghasilkan dokumen .pdf valid (header %PDF-)", async () => {
    const bytes = await buildFinancialReportPdf(SAMPLE);
    expect(Buffer.from(bytes.slice(0, 5)).toString("ascii")).toBe("%PDF-");
    expect(bytes.byteLength).toBeGreaterThan(800);
  });
});
