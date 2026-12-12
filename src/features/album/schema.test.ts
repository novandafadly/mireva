import { describe, expect, it } from "vitest";
import { albumUploadSchema, thankYouInputSchema, whatsappLink } from "./schema";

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
