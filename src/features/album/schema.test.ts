import { describe, expect, it } from "vitest";
import {
  albumUploadSchema,
  buildThankYouImportCandidates,
  filterThankYouMessages,
  interpolateThankYou,
  thankYouInputSchema,
  whatsappLink,
  whatsappShareLink,
} from "./schema";

const base = { slug: "rina-budi", mimeType: "image/jpeg", size: 1000, consent: true };

describe("albumUploadSchema", () => {
  it("accepts a consented image upload", () => {
    expect(albumUploadSchema.parse(base)).toMatchObject({ slug: "rina-budi", uploaderName: "" });
  });
  it("rejects missing or false consent", () => {
    expect(albumUploadSchema.safeParse({ ...base, consent: false }).success).toBe(false);
    expect(albumUploadSchema.safeParse({ ...base, consent: undefined }).success).toBe(false);
    expect(albumUploadSchema.safeParse({ ...base, consent: "true" }).success).toBe(false);
  });
  it("rejects SVG, HTML and oversized files", () => {
    expect(albumUploadSchema.safeParse({ ...base, mimeType: "image/svg+xml" }).success).toBe(false);
    expect(albumUploadSchema.safeParse({ ...base, mimeType: "text/html" }).success).toBe(false);
    expect(albumUploadSchema.safeParse({ ...base, size: 9 * 1024 * 1024 }).success).toBe(false);
  });
});

describe("thankYouInputSchema", () => {
  it("requires a recipient and a message", () => {
    expect(
      thankYouInputSchema.safeParse({ recipientName: "A", message: "Terima kasih" }).success,
    ).toBe(true);
    expect(thankYouInputSchema.safeParse({ recipientName: "", message: "x" }).success).toBe(false);
    expect(thankYouInputSchema.safeParse({ recipientName: "A", message: " " }).success).toBe(false);
  });
});

describe("whatsappLink", () => {
  it("normalises Indonesian numbers and encodes the message", () => {
    expect(whatsappLink("0812-3456-7890", "Halo & terima kasih")).toBe(
      "https://wa.me/6281234567890?text=Halo%20%26%20terima%20kasih",
    );
    expect(whatsappLink("+62 812 3456 7890", "x")).toContain("wa.me/6281234567890");
  });
  it("returns null without a usable number", () => {
    expect(whatsappLink(null, "x")).toBeNull();
    expect(whatsappLink("12", "x")).toBeNull();
  });
});

describe("thankYou helpers", () => {
  it("whatsappShareLink falls back to wa.me/?text= when phone is absent", () => {
    expect(whatsappShareLink(null, "Terima kasih")).toBe("https://wa.me/?text=Terima%20kasih");
    expect(whatsappShareLink("081234567890", "Terima kasih")).toBe(
      "https://wa.me/6281234567890?text=Terima%20kasih",
    );
  });

  it("interpolateThankYou replaces {nama} and {kado}", () => {
    expect(
      interpolateThankYou("Terima kasih Bapak/Ibu {nama} atas {kado}.", {
        name: "Hendra",
        gift: "set alat makan",
      }),
    ).toBe("Terima kasih Bapak/Ibu Hendra atas set alat makan.");
    expect(interpolateThankYou("Terima kasih {nama} atas {kado}.", { name: "Sari" })).toBe(
      "Terima kasih Sari atas tanda kasih.",
    );
  });

  it("filterThankYouMessages filters by status and query", () => {
    const rows = [
      { id: "1", recipientName: "Budi", message: "Halo", sentAt: null },
      { id: "2", recipientName: "Sari", message: "Terima kasih", sentAt: "2026-12-01T00:00:00Z" },
    ];
    expect(filterThankYouMessages(rows, { filter: "unsent", query: "" }).map((r) => r.id)).toEqual([
      "1",
    ]);
    expect(filterThankYouMessages(rows, { filter: "sent", query: "" }).map((r) => r.id)).toEqual([
      "2",
    ]);
    expect(filterThankYouMessages(rows, { filter: "all", query: "bud" }).map((r) => r.id)).toEqual([
      "1",
    ]);
  });

  it("buildThankYouImportCandidates deduplicates existing recipients and selects gift template", () => {
    const res = buildThankYouImportCandidates({
      existingGuestIds: ["g-1"],
      guestsById: new Map([
        ["g-1", "Budi"],
        ["g-2", "Siti"],
        ["g-3", "Agus"],
      ]),
      attendingGuestIds: ["g-1", "g-2"],
      gifts: [
        { guestId: "g-2", kind: "gift_item", label: "Blender" },
        { guestId: "g-3", kind: "envelope_digital", label: "Transfer" },
      ],
      source: "all",
      defaultTemplate: "Hadir: {nama}",
      giftTemplate: "Kado {kado}: {nama}",
    });
    expect(res.skipped).toBe(1);
    expect(res.rows).toEqual([
      { guestId: "g-2", recipientName: "Siti", message: "Kado Blender: Siti" },
      { guestId: "g-3", recipientName: "Agus", message: "Kado tanda kasih: Agus" },
    ]);
  });
});
