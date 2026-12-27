import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { nameInitial, sortGuestsByName } from "./guest-order";

export type RundownPdfItem = {
  sessionName: string;
  timeLabel: string;
  title: string;
  durationMin: number | null;
  pic: string;
  location: string;
};

export type GuestPdfRow = {
  name: string;
  category: string;
  side: string;
  paxQuota: number;
  rsvpSummary: string;
  notes: string;
  groupName?: string;
  sessionsLabel?: string;
};

// D-042 royal plum (#2E0B22)
const PLUM_ACCENT = rgb(0.18, 0.043, 0.133);

/**
 * StandardFonts pdf-lib memakai encoding WinAnsi (ISO-8859-1 / CP1252).
 * Karakter di luar rentang (mis. emoji) disanitasi agar tidak melempar error.
 */
export function toWinAnsiSafe(text: string): string {
  return text
    .replaceAll("—", "-")
    .replaceAll("–", "-")
    .replaceAll("•", "*")
    .replaceAll("…", "...")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function truncate(text: string, max: number): string {
  const clean = toWinAnsiSafe(text);
  if (clean.length <= max) return clean;
  return `${clean.slice(0, Math.max(0, max - 3))}...`;
}

/** Menghasilkan PDF Rundown Hari-H siap cetak (A4, tanpa Chromium, DG-16). */
export async function buildRundownPdf(input: {
  weddingName: string;
  dateLabel: string;
  items: readonly RundownPdfItem[];
}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 44;

  let page = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const drawHeader = () => {
    page.drawText(truncate(`RUNDOWN HARI-H - ${input.weddingName}`, 72), {
      x: margin,
      y,
      size: 15,
      font: bold,
      color: PLUM_ACCENT,
    });
    y -= 18;
    page.drawText(truncate(`Tanggal: ${input.dateLabel}`, 72), {
      x: margin,
      y,
      size: 10,
      font,
      color: rgb(0.35, 0.35, 0.35),
    });
    y -= 20;
    page.drawLine({
      start: { x: margin, y },
      end: { x: pageWidth - margin, y },
      thickness: 1,
      color: rgb(0.82, 0.82, 0.8),
    });
    y -= 18;
  };

  drawHeader();

  if (input.items.length === 0) {
    page.drawText("Belum ada jadwal rundown.", { x: margin, y, size: 11, font });
    return doc.save();
  }

  let currentSession = "";
  for (const item of input.items) {
    if (y < margin + 52) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
      drawHeader();
    }

    if (item.sessionName !== currentSession) {
      currentSession = item.sessionName;
      page.drawText(truncate(currentSession, 60), {
        x: margin,
        y,
        size: 12,
        font: bold,
        color: PLUM_ACCENT,
      });
      y -= 16;
    }

    const durationText = item.durationMin ? ` (${item.durationMin} mnt)` : "";
    page.drawText(truncate(`${item.timeLabel}  ${item.title}${durationText}`, 82), {
      x: margin + 8,
      y,
      size: 10,
      font: bold,
      color: rgb(0.12, 0.12, 0.12),
    });
    y -= 13;

    const metaParts = [
      item.pic ? `PIC: ${item.pic}` : "",
      item.location ? `Lokasi: ${item.location}` : "",
    ].filter(Boolean);

    if (metaParts.length > 0) {
      page.drawText(truncate(metaParts.join(" | "), 90), {
        x: margin + 16,
        y,
        size: 9,
        font,
        color: rgb(0.38, 0.38, 0.38),
      });
      y -= 14;
    } else {
      y -= 6;
    }
  }

  return doc.save();
}

/** Menghasilkan PDF Daftar Tamu alfabetis siap cetak (cadangan offline Hari-H, DG-16). */
export async function buildGuestListPdf(input: {
  weddingName: string;
  dateLabel: string;
  guests: readonly GuestPdfRow[];
}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 40;

  const sorted = sortGuestsByName(input.guests);

  let pageNum = 1;
  let page = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const drawTableHeader = () => {
    page.drawText(truncate(`DAFTAR TAMU ALFABETIS - ${input.weddingName}`, 68), {
      x: margin,
      y,
      size: 14,
      font: bold,
      color: PLUM_ACCENT,
    });
    page.drawText(`Hal ${pageNum}`, {
      x: pageWidth - margin - 42,
      y,
      size: 9,
      font,
      color: rgb(0.4, 0.4, 0.4),
    });
    y -= 16;
    page.drawText(truncate(`Tanggal: ${input.dateLabel} | Total: ${sorted.length} tamu`, 80), {
      x: margin,
      y,
      size: 9,
      font,
      color: rgb(0.35, 0.35, 0.35),
    });
    y -= 18;

    page.drawText("No", { x: margin, y, size: 9, font: bold });
    page.drawText("Nama Tamu", { x: margin + 28, y, size: 9, font: bold });
    page.drawText("Kat / Pihak", { x: margin + 225, y, size: 9, font: bold });
    page.drawText("Kuota", { x: margin + 320, y, size: 9, font: bold });
    page.drawText("RSVP", { x: margin + 362, y, size: 9, font: bold });
    page.drawText("Hadir", { x: margin + 458, y, size: 9, font: bold });
    y -= 6;
    page.drawLine({
      start: { x: margin, y },
      end: { x: pageWidth - margin, y },
      thickness: 0.8,
      color: rgb(0.75, 0.75, 0.75),
    });
    y -= 14;
  };

  drawTableHeader();

  const categoryLabels: Record<string, string> = {
    vip: "VIP",
    family: "Keluarga",
    friend: "Teman",
    colleague: "Rekan",
    regular: "Umum",
  };
  const sideLabels: Record<string, string> = {
    groom: "Pria",
    bride: "Wanita",
    both: "Bersama",
  };

  sorted.forEach((guest, index) => {
    const detailParts = [
      guest.groupName?.trim() ? `Grup: ${guest.groupName.trim()}` : "",
      guest.sessionsLabel?.trim() ? `Sesi: ${guest.sessionsLabel.trim()}` : "",
      guest.notes?.trim() ? `Catatan: ${guest.notes.trim()}` : "",
    ].filter(Boolean);
    const hasDetail = detailParts.length > 0;
    const initial = nameInitial(guest.name);
    const startsLetter = index === 0 || nameInitial(sorted[index - 1]!.name) !== initial;
    const rowHeight = hasDetail ? 26 : 15;

    if (y < margin + rowHeight + (startsLetter ? 20 : 0) + 8) {
      pageNum += 1;
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
      drawTableHeader();
    }

    if (startsLetter) {
      page.drawText(initial, { x: margin, y, size: 11, font: bold, color: PLUM_ACCENT });
      page.drawLine({
        start: { x: margin + 16, y: y + 4 },
        end: { x: pageWidth - margin, y: y + 4 },
        thickness: 0.4,
        color: rgb(0.8, 0.8, 0.8),
      });
      y -= 18;
    }

    const cat = categoryLabels[guest.category] ?? guest.category;
    const side = sideLabels[guest.side] ?? guest.side;

    page.drawText(String(index + 1), { x: margin, y, size: 8.5, font });
    page.drawText(truncate(guest.name, 34), { x: margin + 28, y, size: 8.5, font: bold });
    page.drawText(truncate(`${cat}/${side}`, 16), {
      x: margin + 225,
      y,
      size: 8.5,
      font,
    });
    page.drawText(`${guest.paxQuota} pax`, { x: margin + 320, y, size: 8.5, font });
    page.drawText(truncate(guest.rsvpSummary, 16), { x: margin + 362, y, size: 8.5, font });
    page.drawText("[   ]", { x: margin + 462, y, size: 8.5, font });
    if (hasDetail) {
      page.drawText(truncate(detailParts.join(" | "), 96), {
        x: margin + 28,
        y: y - 10,
        size: 7.5,
        font,
        color: rgb(0.4, 0.36, 0.38),
      });
    }
    y -= rowHeight;
  });

  return doc.save();
}
