import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import {
  buildFinalReportPdf,
  completionPercent,
  netCostRow,
  type FinalReport,
} from "./final-report";

const FULL: FinalReport = {
  weddingName: "Rina & Dimas",
  dateLabel: "2026-12-12",
  generatedAt: "2026-12-20T00:00:00.000Z",
  guests: { totalGuests: 240, attendingPax: 410, checkedInPax: 388 },
  budget: { totalEstimate: 150_000_000, totalPaid: 142_500_000, monetaryGifts: 61_000_000 },
  checklist: { total: 80, done: 74, skipped: 6 },
  album: { approved: 132, pending: 4 },
  thankYou: { total: 240, sent: 200 },
};

describe("completionPercent", () => {
  it("returns 0 for an empty total", () => {
    expect(completionPercent(0, 0)).toBe(0);
  });
  it("rounds to a whole percent and caps at 100", () => {
    expect(completionPercent(1, 3)).toBe(33);
    expect(completionPercent(5, 3)).toBe(100);
  });
});

describe("buildFinalReportPdf", () => {
  it("produces a valid PDF with all sections", async () => {
    const bytes = await buildFinalReportPdf(FULL);
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(1);
  });

  it("skips sections the viewer cannot access without throwing", async () => {
    const bytes = await buildFinalReportPdf({
      ...FULL,
      guests: null,
      budget: null,
      checklist: null,
      album: null,
      thankYou: null,
    });
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
  });

  it("survives emoji and non-latin characters in names", async () => {
    const bytes = await buildFinalReportPdf({ ...FULL, weddingName: "Rina 💍 & Dimas 花" });
    expect(bytes.byteLength).toBeGreaterThan(500);
  });
});

describe("netCostRow", () => {
  it("shows net cost when payments exceed gifts", () => {
    expect(netCostRow(100_000_000, 40_000_000)).toEqual(["Biaya bersih", "Rp\u00a060.000.000"]);
  });
  it("shows the surplus instead of a negative amount when gifts exceed payments", () => {
    expect(netCostRow(40_000_000, 100_000_000)).toEqual(["Kelebihan amplop", "Rp\u00a060.000.000"]);
  });
});

describe("buildFinalReportPdf with gifts above payments", () => {
  it("does not throw", async () => {
    const bytes = await buildFinalReportPdf({
      ...FULL,
      budget: { totalEstimate: 50_000_000, totalPaid: 40_000_000, monetaryGifts: 61_000_000 },
    });
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
  });
});
