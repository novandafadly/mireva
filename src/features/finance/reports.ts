import ExcelJS from "exceljs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { toWinAnsiSafe } from "@/features/event-day/pdf";
import { formatRupiah } from "@/lib/money";
import type { GiftRecapSummary, MonthlyCashflowRow, PartyBalanceSummary } from "./calc";

export type FinancialReportInput = {
  weddingName: string;
  generatedAt: string;
  totalEstimate: number;
  totalPaid: number;
  parties: readonly PartyBalanceSummary[];
  cashflow: readonly MonthlyCashflowRow[];
  giftRecap: GiftRecapSummary;
};

/** Laporan keuangan Excel (.xlsx) tanpa Chromium (DG-16). */
export async function buildFinancialReportXlsx(input: FinancialReportInput): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook();
  wb.created = new Date(input.generatedAt);

  const summary = wb.addWorksheet("Ringkasan");
  summary.addRow(["Laporan Keuangan Pernikahan", input.weddingName]);
  summary.addRow(["Dibuat pada", input.generatedAt]);
  summary.addRow([]);
  summary.addRow(["Metrik", "Nominal (Rp)"]);
  summary.addRow(["Total Estimasi Anggaran", input.totalEstimate]);
  summary.addRow(["Total Realisasi Dibayar", input.totalPaid]);
  summary.addRow(["Total Amplop Tunai", input.giftRecap.cashTotal]);
  summary.addRow(["Total Amplop Digital / Dana", input.giftRecap.digitalTotal]);
  summary.addRow(["Total Amplop Moneter", input.giftRecap.totalMonetaryGifts]);
  summary.addRow(["Biaya Bersih (Realisasi - Amplop)", input.giftRecap.netWeddingCost]);

  const partiesSheet = wb.addWorksheet("Patungan Pihak");
  partiesSheet.addRow([
    "Pihak",
    "Peran",
    "Porsi Estimasi",
    "Bayar Langsung",
    "Kontribusi",
    "Selisih Bersih",
  ]);
  for (const p of input.parties) {
    partiesSheet.addRow([
      p.name,
      p.role,
      p.allocatedEstimate,
      p.paidDirectly,
      p.contributed,
      p.netBalance,
    ]);
  }

  const cashflowSheet = wb.addWorksheet("Arus Kas Bulanan");
  cashflowSheet.addRow(["Bulan", "Terjadwal (Rp)", "Terbayar (Rp)"]);
  for (const row of input.cashflow) {
    cashflowSheet.addRow([row.month, row.scheduledAmount, row.paidAmount]);
  }

  const buffer = await wb.xlsx.writeBuffer();
  return new Uint8Array(buffer as ArrayBuffer);
}

/** Laporan keuangan PDF (.pdf) ringan menggunakan pdf-lib tanpa Chromium (DG-16). */
export async function buildFinancialReportPdf(input: FinancialReportInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const page = doc.addPage([595.28, 841.89]);
  const margin = 44;
  let y = 796;

  page.drawText(toWinAnsiSafe(`LAPORAN KEUANGAN - ${input.weddingName}`), {
    x: margin,
    y,
    size: 15,
    font: bold,
    color: rgb(0.18, 0.35, 0.27),
  });
  y -= 18;
  page.drawText(toWinAnsiSafe(`Dibuat: ${input.generatedAt.slice(0, 10)}`), {
    x: margin,
    y,
    size: 9.5,
    font,
    color: rgb(0.4, 0.4, 0.4),
  });
  y -= 24;

  const lines: Array<[string, string]> = [
    ["Total Estimasi Anggaran", formatRupiah(input.totalEstimate)],
    ["Total Realisasi Terbayar", formatRupiah(input.totalPaid)],
    ["Total Amplop Tunai", formatRupiah(input.giftRecap.cashTotal)],
    ["Total Amplop Digital / Dana", formatRupiah(input.giftRecap.digitalTotal)],
    ["Biaya Bersih Pasca-Acara", formatRupiah(Math.max(0, input.giftRecap.netWeddingCost))],
  ];

  for (const [label, value] of lines) {
    page.drawText(toWinAnsiSafe(label), { x: margin, y, size: 10.5, font });
    page.drawText(toWinAnsiSafe(value), { x: 340, y, size: 10.5, font: bold });
    y -= 18;
  }

  y -= 14;
  page.drawText("Ringkasan Patungan Pihak", {
    x: margin,
    y,
    size: 12,
    font: bold,
    color: rgb(0.18, 0.35, 0.27),
  });
  y -= 16;

  if (input.parties.length === 0) {
    page.drawText("Belum ada pihak patungan tercatat.", { x: margin, y, size: 10, font });
    y -= 16;
  } else {
    for (const p of input.parties.slice(0, 15)) {
      page.drawText(
        toWinAnsiSafe(
          `${p.name} | Porsi: ${formatRupiah(p.allocatedEstimate)} | Dana masuk: ${formatRupiah(p.totalFunded)}`,
        ),
        { x: margin, y, size: 9.5, font },
      );
      y -= 15;
    }
  }

  y -= 12;
  page.drawText("Arus Kas Bulanan", {
    x: margin,
    y,
    size: 12,
    font: bold,
    color: rgb(0.18, 0.35, 0.27),
  });
  y -= 16;

  for (const row of input.cashflow.slice(0, 12)) {
    page.drawText(
      toWinAnsiSafe(
        `${row.month} | Terbayar: ${formatRupiah(row.paidAmount)} | Terjadwal: ${formatRupiah(row.scheduledAmount)}`,
      ),
      { x: margin, y, size: 9.5, font },
    );
    y -= 14;
  }

  return doc.save();
}
