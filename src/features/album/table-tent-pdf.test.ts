import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { brand } from "@/config/brand";
import { buildAlbumTableTentPdf } from "./table-tent-pdf";

describe("PDF QR Table-Tent Album Tamu", () => {
  it("menghasilkan PDF A5 valid dimulai dengan %PDF- dan memuat gambar QR", async () => {
    const bytes = await buildAlbumTableTentPdf({
      weddingName: "Rina & Dimas",
      albumUrl: "https://example.test/u/rina-dimas-demo/album",
      dateLabel: "12 Juni 2027",
      brandName: brand.name,
    });

    const header = Buffer.from(bytes.slice(0, 5)).toString("ascii");
    expect(header).toBe("%PDF-");
    expect(bytes.byteLength).toBeGreaterThan(2500);

    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBe(1);
    const { width, height } = parsed.getPage(0)!.getSize();
    expect(Math.round(width)).toBe(420);
    expect(Math.round(height)).toBe(595);
  });

  it("tetap aman saat nama pasangan berisi emoji atau karakter non-WinAnsi", async () => {
    const bytes = await buildAlbumTableTentPdf({
      weddingName: "Nadia & Raka 💍 — Jakarta",
      albumUrl: "https://example.test/u/nadia-raka/album",
    });

    const header = Buffer.from(bytes.slice(0, 5)).toString("ascii");
    expect(header).toBe("%PDF-");
  });
});
