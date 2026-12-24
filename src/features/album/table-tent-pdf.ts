import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import QRCode from "qrcode";
import { brand } from "@/config/brand";
import { toWinAnsiSafe } from "@/features/event-day/pdf";

const CREAM_BG = rgb(0.988, 0.973, 0.949); // #FCF8F2
const PLUM_INK = rgb(0.18, 0.043, 0.133); // #2E0B22
const PLUM_MUTED = rgb(0.41, 0.28, 0.36);
const LIME_ACCENT = rgb(0.894, 0.961, 0.42); // #E4F56B
const WHITE = rgb(1, 1, 1);

function drawCentered(
  page: ReturnType<PDFDocument["addPage"]>,
  text: string,
  font: PDFFont,
  size: number,
  y: number,
  color: ReturnType<typeof rgb>,
  maxWidth: number,
) {
  let clean = toWinAnsiSafe(text);
  while (clean.length > 4 && font.widthOfTextAtSize(clean, size) > maxWidth) {
    clean = `${clean.slice(0, -4)}...`;
  }
  const width = font.widthOfTextAtSize(clean, size);
  page.drawText(clean, {
    x: (page.getWidth() - width) / 2,
    y,
    size,
    font,
    color,
  });
}

/**
 * Menghasilkan PDF kartu QR Table-Tent ukuran A5 potret (siap cetak di meja tamu)
 * memakai qrcode + pdf-lib tanpa Chromium.
 */
export async function buildAlbumTableTentPdf(input: {
  weddingName: string;
  albumUrl: string;
  dateLabel?: string;
  brandName?: string;
}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const sans = await doc.embedFont(StandardFonts.Helvetica);
  const sansBold = await doc.embedFont(StandardFonts.HelveticaBold);

  // A5 potret (148 x 210 mm)
  const pageWidth = 419.53;
  const pageHeight = 595.28;
  const page = doc.addPage([pageWidth, pageHeight]);

  // Latar krem hangat + aksen lime atas + bingkai ganda royal plum
  page.drawRectangle({ x: 0, y: 0, width: pageWidth, height: pageHeight, color: CREAM_BG });
  page.drawRectangle({
    x: 0,
    y: pageHeight - 10,
    width: pageWidth,
    height: 10,
    color: LIME_ACCENT,
  });
  page.drawRectangle({
    x: 20,
    y: 20,
    width: pageWidth - 40,
    height: pageHeight - 40,
    borderColor: PLUM_INK,
    borderWidth: 1.5,
  });
  page.drawRectangle({
    x: 26,
    y: 26,
    width: pageWidth - 52,
    height: pageHeight - 52,
    borderColor: PLUM_MUTED,
    borderWidth: 0.5,
  });

  const maxTextWidth = pageWidth - 88;
  drawCentered(page, "ALBUM FOTO TAMU", sansBold, 9.5, pageHeight - 78, PLUM_MUTED, maxTextWidth);
  drawCentered(page, "Abadikan Momen Kami", serif, 30, pageHeight - 118, PLUM_INK, maxTextWidth);
  drawCentered(page, input.weddingName, serif, 19, pageHeight - 150, PLUM_MUTED, maxTextWidth);
  if (input.dateLabel) {
    drawCentered(page, input.dateLabel, sans, 10, pageHeight - 172, PLUM_MUTED, maxTextWidth);
  }

  // QR kontras tinggi (royal plum di atas putih bersih)
  const qrPng = await QRCode.toBuffer(input.albumUrl, {
    type: "png",
    width: 512,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#2E0B22", light: "#FFFFFF" },
  });
  const qrImage = await doc.embedPng(qrPng);
  const qrFrameSize = 216;
  const qrFrameX = (pageWidth - qrFrameSize) / 2;
  const qrFrameY = 186;

  page.drawRectangle({
    x: qrFrameX - 12,
    y: qrFrameY - 12,
    width: qrFrameSize + 24,
    height: qrFrameSize + 24,
    color: WHITE,
    borderColor: PLUM_INK,
    borderWidth: 1,
  });
  page.drawImage(qrImage, {
    x: qrFrameX,
    y: qrFrameY,
    width: qrFrameSize,
    height: qrFrameSize,
  });

  drawCentered(
    page,
    "Arahkan kamera ponsel ke kode QR ini",
    sansBold,
    11,
    144,
    PLUM_INK,
    maxTextWidth,
  );
  drawCentered(
    page,
    "untuk mengunggah foto terbaik dari meja Anda.",
    sans,
    10.5,
    127,
    PLUM_MUTED,
    maxTextWidth,
  );
  drawCentered(
    page,
    input.albumUrl.replace(/^https?:\/\//, ""),
    sans,
    8.5,
    92,
    PLUM_MUTED,
    maxTextWidth,
  );

  page.drawLine({
    start: { x: 145, y: 70 },
    end: { x: pageWidth - 145, y: 70 },
    thickness: 0.75,
    color: PLUM_MUTED,
  });
  drawCentered(
    page,
    `Dibuat dengan ${input.brandName ?? brand.name}`,
    sans,
    8.5,
    50,
    PLUM_MUTED,
    maxTextWidth,
  );

  return doc.save();
}
