import { describe, expect, it } from "vitest";
import { weddingSettingsSchema } from "./settings-schema";

const base = {
  displayName: " Rina & Dimas ",
  partnerA: "Rina",
  partnerB: "Dimas",
  dateMode: "exact",
  dateStart: "2027-05-10",
  dateEnd: "",
  city: "Bandung",
  timezone: "Asia/Jakarta",
  guestEstimate: "300",
  totalBudget: "150.000.000",
};

describe("weddingSettingsSchema", () => {
  it("menerima dan merapikan pembaruan metadata wedding", () => {
    const parsed = weddingSettingsSchema.parse(base);
    expect(parsed).toMatchObject({
      displayName: "Rina & Dimas",
      partnerA: "Rina",
      partnerB: "Dimas",
      dateStart: "2027-05-10",
      dateEnd: null,
      dateIsFinal: true,
      city: "Bandung",
      timezone: "Asia/Jakarta",
      guestEstimate: 300,
      totalBudget: 150_000_000,
    });
  });

  it("menolak displayName kosong atau > 120 karakter", () => {
    expect(weddingSettingsSchema.safeParse({ ...base, displayName: "   " }).success).toBe(false);
    expect(weddingSettingsSchema.safeParse({ ...base, displayName: "A".repeat(121) }).success).toBe(
      false,
    );
  });

  it("menolak rentang tanggal yang terbalik dan mengosongkan saat unknown", () => {
    expect(
      weddingSettingsSchema.safeParse({
        ...base,
        dateMode: "range",
        dateStart: "2027-06-10",
        dateEnd: "2027-05-01",
      }).success,
    ).toBe(false);

    const unknown = weddingSettingsSchema.parse({ ...base, dateMode: "unknown" });
    expect(unknown.dateStart).toBeNull();
    expect(unknown.dateEnd).toBeNull();
    expect(unknown.dateIsFinal).toBe(false);
  });
});
