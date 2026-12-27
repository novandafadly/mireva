import ExcelJS from "exceljs";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { netCostLine } from "./calc";
import { buildGiftsCsv, formatGiftKind, formatGiftSource } from "./labels";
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
  budgetItems: Array.from({ length: 30 }, (_, i) => ({
    categoryName: "Katering",
    name: `Pos Anggaran ${i + 1}`,
    effectiveEstimate: 2_500_000,
  })),
  payments: Array.from({ length: 25 }, (_, i) => ({
    label: `Termin ${i + 1}`,
    itemName: "Katering",
    amount: 3_000_000,
    status: i % 2 === 0 ? "paid" : "scheduled",
    date: "2027-01-15",
    partyName: "Keluarga Rina",
  })),
  gifts: [
    {
      label: "Budi Santoso",
      kind: "envelope_cash",
      source: "checkin",
      amount: 500_000,
      guestName: "Budi Santoso",
    },
  ],
};

describe("laporan keuangan Excel & PDF (tanpa Chromium, DG-16)", () => {
  it("menghasilkan workbook .xlsx valid dengan sheet rincian pos, transaksi, dan amplop", async () => {
    const bytes = await buildFinancialReportXlsx(SAMPLE);
    expect(bytes[0]).toBe(0x50); // P
    expect(bytes[1]).toBe(0x4b); // K
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(new Uint8Array(bytes).buffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual([
      "Ringkasan",
      "Patungan Pihak",
      "Arus Kas Bulanan",
      "Pos Anggaran",
      "Transaksi",
      "Amplop & Kado",
    ]);
  });

  it("menghasilkan dokumen .pdf valid multi-halaman ketika rincian panjang", async () => {
    const bytes = await buildFinancialReportPdf(SAMPLE);
    expect(Buffer.from(bytes.slice(0, 5)).toString("ascii")).toBe("%PDF-");
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(2);
  });
});

describe("label dan CSV amplop/kado", () => {
  it("menerjemahkan enum ke Bahasa Indonesia dan menetralkan formula CSV", () => {
    expect(formatGiftKind("envelope_cash")).toBe("Amplop Tunai");
    expect(formatGiftSource("checkin")).toBe("Check-in Hari H");
    const csv = buildGiftsCsv([
      {
        label: "=SUM(A1)",
        kind: "envelope_digital",
        source: "manual",
        amount: 250000,
        guestName: "Siti",
        description: "Transfer BCA",
      },
    ]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"\'=SUM(A1)"');
    expect(csv).toContain('"Amplop Digital"');
    expect(csv).toContain('"Manual"');
  });
});

describe("amplop melebihi realisasi (surplus)", () => {
  const SURPLUS = {
    ...SAMPLE,
    giftRecap: { ...SAMPLE.giftRecap, totalMonetaryGifts: 90_000_000, netWeddingCost: -15_000_000 },
  };

  it("satu aturan: biaya bersih positif, surplus positif dengan label sendiri", () => {
    expect(netCostLine(40)).toEqual({ label: "Biaya bersih", amount: 40, isSurplus: false });
    expect(netCostLine(-15)).toEqual({ label: "Surplus", amount: 15, isSurplus: true });
    expect(netCostLine(0).isSurplus).toBe(false);
  });

  it("PDF tidak galat dan Excel menulis surplus sebagai angka positif berlabel", async () => {
    const pdf = await buildFinancialReportPdf(SURPLUS);
    expect((await PDFDocument.load(pdf)).getPageCount()).toBeGreaterThan(0);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(Buffer.from(await buildFinancialReportXlsx(SURPLUS)) as never);
    const rows: unknown[][] = [];
    wb.worksheets[0]!.eachRow((row) => rows.push(row.values as unknown[]));
    const net = rows.find((r) => String(r[1]).startsWith("Surplus"));
    expect(net?.[2]).toBe(15_000_000);
  });
});
