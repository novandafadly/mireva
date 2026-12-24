import { describe, expect, it } from "vitest";
import {
  buildUniformsCsv,
  isSeserahanPhotoPath,
  itemInputSchema,
  personInputSchema,
  seserahanPhotoPath,
  summarizeUniforms,
} from "./schema";

describe("itemInputSchema", () => {
  it("parses a valid item and converts the rupiah amount", () => {
    const parsed = itemInputSchema.parse({
      name: " Mukena ",
      notes: "",
      quantity: "2",
      amount: "1.500.000",
    });
    expect(parsed).toMatchObject({ name: "Mukena", quantity: 2, estimatedAmount: 1_500_000 });
  });

  it("treats an empty amount as zero", () => {
    expect(itemInputSchema.parse({ name: "Tas", quantity: "1", amount: "" }).estimatedAmount).toBe(
      0,
    );
  });

  it("rejects blank names, bad quantities and bad amounts", () => {
    expect(itemInputSchema.safeParse({ name: "  ", quantity: "1", amount: "" }).success).toBe(
      false,
    );
    expect(itemInputSchema.safeParse({ name: "A", quantity: "0", amount: "" }).success).toBe(false);
    expect(itemInputSchema.safeParse({ name: "A", quantity: "1", amount: "12,5" }).success).toBe(
      false,
    );
  });
});

describe("personInputSchema", () => {
  it("accepts a person with optional fields blank", () => {
    expect(personInputSchema.parse({ name: "Sinta", role: "", size: "", color: "" })).toMatchObject(
      { name: "Sinta", notes: "" },
    );
  });
  it("rejects a blank name", () => {
    expect(personInputSchema.safeParse({ name: "" }).success).toBe(false);
  });
});

describe("photo paths", () => {
  const wedding = "11111111-1111-4111-8111-111111111111";
  const file = "22222222-2222-4222-8222-222222222222";

  it("builds and recognises paths inside the wedding seserahan folder", () => {
    const path = seserahanPhotoPath(wedding, file, "image/jpeg");
    expect(path).toBe(`${wedding}/seserahan/${file}.jpg`);
    expect(isSeserahanPhotoPath(path, wedding)).toBe(true);
  });

  it("rejects paths of another wedding, folder or extension", () => {
    expect(isSeserahanPhotoPath(`${file}/seserahan/${file}.jpg`, wedding)).toBe(false);
    expect(isSeserahanPhotoPath(`${wedding}/moodboard/${file}.jpg`, wedding)).toBe(false);
    expect(isSeserahanPhotoPath(`${wedding}/seserahan/${file}.exe`, wedding)).toBe(false);
    expect(isSeserahanPhotoPath(`${wedding}/seserahan/../x.jpg`, wedding)).toBe(false);
  });
});

describe("uniform recap & CSV", () => {
  it("summarizes sizes and colors case-insensitively and exports formula-safe CSV", () => {
    const summary = summarizeUniforms([
      { size: "m", color: "Sage" },
      { size: "M", color: "Sage" },
      { size: "", color: "" },
    ]);
    expect(summary.bySize).toEqual([
      ["Belum diisi", 1],
      ["M", 2],
    ]);
    expect(summary.byColor).toEqual([
      ["Sage", 2],
      ["Belum diisi", 1],
    ]);
    const csv = buildUniformsCsv([
      {
        name: "=Bad",
        role: "Ibu",
        size: "XL",
        color: "Plum",
        status: "ready",
        notes: "Lengan panjang",
      },
    ]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"\'=Bad"');
    expect(csv).toContain('"Siap"');
  });
});
