import ExcelJS from "exceljs";
import { PDFDocument, StandardFonts, rgb, type PDFPage } from "pdf-lib";
import { toWinAnsiSafe } from "@/features/event-day/pdf";
import { formatRupiah } from "@/lib/money";
import {
  netCostLine,
  type GiftRecapSummary,
  type MonthlyCashflowRow,
  type PartyBalanceSummary,
} from "./calc";
import { formatGiftKind, formatGiftSource, formatPartyRole, formatPaymentStatus } from "./labels";

export type FinancialReportBudgetItem = {
  categoryName: string;
  name: string;
  effectiveEstimate: number;
};

export type FinancialReportPayment = {
  label: string;
  itemName: string;
  amount: number;
  status: string;
  date: string | null;
  partyName: string | null;
};

export type FinancialReportGift = {
  label: string;
  kind: string;
  source: string;
  amount: number | null;
  guestName?: string | null;
};

export type FinancialReportInput = {
  weddingName: string;
  generatedAt: string;
  totalEstimate: number;
  totalPaid: number;
  parties: readonly PartyBalanceSummary[];
  cashflow: readonly MonthlyCashflowRow[];
  giftRecap: GiftRecapSummary;
  budgetItems?: readonly FinancialReportBudgetItem[];
  payments?: readonly FinancialReportPayment[];
  gifts?: readonly FinancialReportGift[];
};

const PLUM = rgb(0.18, 0.043, 0.133); // #2E0B22 (D-042)
const MUTED = rgb(0.4, 0.36, 0.38);

/** Laporan keuangan Excel (.xlsx) lengkap tanpa Chromium (DG-16). */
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
  const netLine = netCostLine(input.giftRecap.netWeddingCost);
  summary.addRow([
    netLine.isSurplus ? "Surplus (Amplop - Realisasi)" : "Biaya Bersih (Realisasi - Amplop)",
    netLine.amount,
  ]);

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
      formatPartyRole(p.role),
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

  const itemsSheet = wb.addWorksheet("Pos Anggaran");
  itemsSheet.addRow(["Kategori", "Nama Pos", "Estimasi Efektif (Rp)"]);
  for (const item of input.budgetItems ?? []) {
    itemsSheet.addRow([item.categoryName, item.name, item.effectiveEstimate]);
  }

  const paymentsSheet = wb.addWorksheet("Transaksi");
  paymentsSheet.addRow([
    "Label",
    "Pos Anggaran",
    "Status",
    "Tanggal",
    "Pihak Pembayar",
    "Nominal (Rp)",
  ]);
  for (const pay of input.payments ?? []) {
    paymentsSheet.addRow([
      pay.label,
      pay.itemName,
      formatPaymentStatus(pay.status),
      pay.date ?? "",
      pay.partyName ?? "",
      pay.amount,
    ]);
  }

  const giftsSheet = wb.addWorksheet("Amplop & Kado");
  giftsSheet.addRow(["Label / Pengirim", "Tamu", "Jenis", "Sumber", "Nominal (Rp)"]);
  for (const g of input.gifts ?? []) {
    giftsSheet.addRow([
      g.label || "Amplop / Kado",
      g.guestName ?? "",
      formatGiftKind(g.kind),
      formatGiftSource(g.source),
      g.amount ?? "",
    ]);
  }

  const buffer = await wb.xlsx.writeBuffer();
  return new Uint8Array(buffer as ArrayBuffer);
}

/** Laporan keuangan PDF (.pdf) multi-halaman menggunakan pdf-lib tanpa Chromium (DG-16). */
export async function buildFinancialReportPdf(input: FinancialReportInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 44;
  let page: PDFPage = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - 48;

  const ensureSpace = (needed: number) => {
    if (y - needed >= 52) return;
    page = doc.addPage([pageWidth, pageHeight]);
    y = pageHeight - 48;
  };

  const drawHeading = (text: string) => {
    ensureSpace(34);
    y -= 10;
    page.drawText(toWinAnsiSafe(text), {
      x: margin,
      y,
      size: 12,
      font: bold,
      color: PLUM,
    });
    y -= 16;
  };

  const drawRow = (text: string, size = 9) => {
    ensureSpace(16);
    page.drawText(toWinAnsiSafe(text), { x: margin, y, size, font });
    y -= 14;
  };

  page.drawText(toWinAnsiSafe(`LAPORAN KEUANGAN - ${input.weddingName}`), {
    x: margin,
    y,
    size: 15,
    font: bold,
    color: PLUM,
  });
  y -= 18;
  page.drawText(toWinAnsiSafe(`Dibuat: ${input.generatedAt.slice(0, 10)}`), {
    x: margin,
    y,
    size: 9.5,
    font,
    color: MUTED,
  });
  y -= 24;

  const lines: Array<[string, string]> = [
    ["Total Estimasi Anggaran", formatRupiah(input.totalEstimate)],
    ["Total Realisasi Terbayar", formatRupiah(input.totalPaid)],
    ["Total Amplop Tunai", formatRupiah(input.giftRecap.cashTotal)],
    ["Total Amplop Digital / Dana", formatRupiah(input.giftRecap.digitalTotal)],
    [
      `${netCostLine(input.giftRecap.netWeddingCost).label} Pasca-Acara`,
      formatRupiah(netCostLine(input.giftRecap.netWeddingCost).amount),
    ],
  ];

  for (const [label, value] of lines) {
    ensureSpace(18);
    page.drawText(toWinAnsiSafe(label), { x: margin, y, size: 10.5, font });
    page.drawText(toWinAnsiSafe(value), { x: 340, y, size: 10.5, font: bold });
    y -= 18;
  }

  drawHeading("Ringkasan Patungan Pihak");
  if (input.parties.length === 0) {
    drawRow("Belum ada pihak patungan tercatat.", 9.5);
  } else {
    for (const p of input.parties) {
      drawRow(
        `${p.name} (${formatPartyRole(p.role)}) | Porsi: ${formatRupiah(p.allocatedEstimate)} | Masuk: ${formatRupiah(p.totalFunded)}`,
      );
    }
  }

  drawHeading("Arus Kas Bulanan");
  if (input.cashflow.length === 0) {
    drawRow("Belum ada jadwal arus kas.", 9.5);
  } else {
    for (const row of input.cashflow) {
      drawRow(
        `${row.month} | Terbayar: ${formatRupiah(row.paidAmount)} | Terjadwal: ${formatRupiah(row.scheduledAmount)}`,
      );
    }
  }

  if (input.budgetItems && input.budgetItems.length > 0) {
    drawHeading(`Rincian Pos Anggaran (${input.budgetItems.length} pos)`);
    for (const item of input.budgetItems) {
      drawRow(
        `${item.categoryName} - ${item.name} | Estimasi: ${formatRupiah(item.effectiveEstimate)}`,
      );
    }
  }

  if (input.payments && input.payments.length > 0) {
    drawHeading(`Daftar Transaksi Pembayaran (${input.payments.length} transaksi)`);
    for (const pay of input.payments) {
      const meta = [
        formatPaymentStatus(pay.status),
        pay.date ?? "-",
        pay.partyName ? `Oleh: ${pay.partyName}` : null,
      ]
        .filter(Boolean)
        .join(" | ");
      drawRow(`${pay.label} (${pay.itemName}) | ${formatRupiah(pay.amount)} | ${meta}`);
    }
  }

  if (input.gifts && input.gifts.length > 0) {
    drawHeading(`Daftar Amplop & Kado (${input.gifts.length} catatan)`);
    for (const g of input.gifts) {
      const amountLabel = g.amount !== null ? formatRupiah(g.amount) : "Kado fisik";
      drawRow(
        `${g.label || "Amplop / Kado"} | ${formatGiftKind(g.kind)} (${formatGiftSource(g.source)}) | ${amountLabel}`,
      );
    }
  }

  const totalPages = doc.getPageCount();
  doc.getPages().forEach((p, idx) => {
    p.drawText(toWinAnsiSafe(`Halaman ${idx + 1} dari ${totalPages}`), {
      x: margin,
      y: 26,
      size: 8,
      font,
      color: MUTED,
    });
  });

  return doc.save();
}
