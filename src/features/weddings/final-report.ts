import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { toWinAnsiSafe } from "@/features/event-day/pdf";
import { netCostLine } from "@/features/finance/calc";
import { formatRupiah } from "@/lib/money";

/**
 * Each section is null when the viewer lacks access to the module behind it,
 * so a collaborator never sees figures their role cannot read.
 */
export type FinalReport = {
  weddingName: string;
  dateLabel: string;
  generatedAt: string;
  guests: { totalGuests: number; attendingPax: number; checkedInPax: number } | null;
  budget: { totalEstimate: number; totalPaid: number; monetaryGifts: number } | null;
  checklist: { total: number; done: number; skipped: number } | null;
  album: { approved: number; pending: number } | null;
  thankYou: { total: number; sent: number } | null;
};

export function completionPercent(done: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((done / total) * 100));
}

type Row = readonly [label: string, value: string];

/** Amplop yang melebihi pembayaran menghasilkan selisih negatif; Rupiah tidak boleh negatif. */
export function netCostRow(totalPaid: number, monetaryGifts: number): Row {
  const line = netCostLine(totalPaid - monetaryGifts);
  return [line.label, formatRupiah(line.amount)];
}

function sections(report: FinalReport): { title: string; rows: Row[] }[] {
  const out: { title: string; rows: Row[] }[] = [];
  if (report.guests) {
    const g = report.guests;
    out.push({
      title: "Tamu",
      rows: [
        ["Total tamu terdaftar", String(g.totalGuests)],
        ["Konfirmasi hadir (orang)", String(g.attendingPax)],
        ["Check-in aktual (orang)", String(g.checkedInPax)],
        ["Tingkat kehadiran", `${completionPercent(g.checkedInPax, g.attendingPax)}%`],
      ],
    });
  }
  if (report.budget) {
    const b = report.budget;
    out.push({
      title: "Anggaran",
      rows: [
        ["Total estimasi", formatRupiah(b.totalEstimate)],
        ["Total realisasi dibayar", formatRupiah(b.totalPaid)],
        ["Total amplop uang", formatRupiah(b.monetaryGifts)],
        netCostRow(b.totalPaid, b.monetaryGifts),
      ],
    });
  }
  if (report.checklist) {
    const c = report.checklist;
    out.push({
      title: "Persiapan",
      rows: [
        ["Tugas selesai", `${c.done} dari ${c.total}`],
        ["Dilewati", String(c.skipped)],
        ["Kemajuan", `${completionPercent(c.done, c.total)}%`],
      ],
    });
  }
  if (report.album) {
    out.push({
      title: "Album bersama",
      rows: [
        ["Foto disetujui", String(report.album.approved)],
        ["Menunggu moderasi", String(report.album.pending)],
      ],
    });
  }
  if (report.thankYou) {
    out.push({
      title: "Ucapan terima kasih",
      rows: [
        ["Dikirim", `${report.thankYou.sent} dari ${report.thankYou.total}`],
        ["Kemajuan", `${completionPercent(report.thankYou.sent, report.thankYou.total)}%`],
      ],
    });
  }
  return out;
}

/** One-page-per-overflow A4 summary after the event, no Chromium (DG-16). */
export async function buildFinalReportPdf(report: FinalReport): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const margin = 48;
  const pageHeight = 841.89;
  const green = rgb(0.18, 0.35, 0.27);
  const grey = rgb(0.38, 0.38, 0.38);

  let page = doc.addPage([595.28, pageHeight]);
  let y = pageHeight - margin;

  page.drawText(toWinAnsiSafe(`LAPORAN AKHIR - ${report.weddingName}`).slice(0, 70), {
    x: margin,
    y,
    size: 17,
    font: bold,
    color: green,
  });
  y -= 20;
  page.drawText(toWinAnsiSafe(`Tanggal acara: ${report.dateLabel}`), {
    x: margin,
    y,
    size: 10,
    font,
    color: grey,
  });
  y -= 13;
  page.drawText(toWinAnsiSafe(`Dibuat: ${report.generatedAt.slice(0, 10)}`), {
    x: margin,
    y,
    size: 10,
    font,
    color: grey,
  });
  y -= 26;

  const body = sections(report);
  if (body.length === 0) {
    page.drawText("Tidak ada data yang dapat ditampilkan untuk peran kamu.", {
      x: margin,
      y,
      size: 11,
      font,
    });
    return doc.save();
  }

  for (const section of body) {
    const needed = 28 + section.rows.length * 16;
    if (y - needed < margin) {
      page = doc.addPage([595.28, pageHeight]);
      y = pageHeight - margin;
    }
    page.drawText(toWinAnsiSafe(section.title), {
      x: margin,
      y,
      size: 12.5,
      font: bold,
      color: green,
    });
    y -= 6;
    page.drawLine({
      start: { x: margin, y },
      end: { x: 595.28 - margin, y },
      thickness: 0.8,
      color: rgb(0.82, 0.82, 0.8),
    });
    y -= 16;
    for (const [label, value] of section.rows) {
      page.drawText(toWinAnsiSafe(label), { x: margin + 6, y, size: 10.5, font });
      page.drawText(toWinAnsiSafe(value), { x: margin + 260, y, size: 10.5, font: bold });
      y -= 16;
    }
    y -= 14;
  }

  return doc.save();
}
