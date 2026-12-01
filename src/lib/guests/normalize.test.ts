import { describe, expect, it } from "vitest";
import { normalizeGuestName, normalizeGuestPhone, summarizeSideQuotas } from "./normalize";

describe("normalizeGuestName", () => {
  it("merapikan spasi dan mengubah ke huruf kecil", () => {
    expect(normalizeGuestName("  Budi   Santoso  ")).toBe("budi santoso");
    expect(normalizeGuestName("DR. Rina\tWijaya")).toBe("dr. rina wijaya");
  });

  it("mengembalikan string kosong untuk spasi saja", () => {
    expect(normalizeGuestName("   ")).toBe("");
  });
});

describe("normalizeGuestPhone", () => {
  it.each([
    ["0812-3456-7890", "+6281234567890"],
    ["0812 3456 7890", "+6281234567890"],
    ["62 813 1111 2222", "+6281311112222"],
    ["+62 813-1111-2222", "+6281311112222"],
    ["+62 0817-2222-3333", "+6281722223333"],
    ["81599990000", "+6281599990000"],
    ["+65 9123 4567", "+6591234567"],
    ["", null],
    ["   ", null],
    [null, null],
    [undefined, null],
    ["---", null],
  ])("mengubah %s menjadi %s", (input, expected) => {
    expect(normalizeGuestPhone(input)).toBe(expected);
  });
});

describe("summarizeSideQuotas (DG-08: total pax_quota, side='both' terpisah)", () => {
  it("menghitung total pax_quota tiap pihak secara terpisah dan menandai kelebihan kuota", () => {
    const summary = summarizeSideQuotas(
      [
        { side: "groom", paxQuota: 2 },
        { side: "groom", paxQuota: 3 },
        { side: "bride", paxQuota: 4 },
        { side: "both", paxQuota: 6 },
      ],
      { groom: 4, bride: 10 },
    );

    expect(summary).toEqual({
      totalRows: 4,
      totalPax: 15,
      groom: { rows: 2, pax: 5, quota: 4, over: true },
      bride: { rows: 1, pax: 4, quota: 10, over: false },
      both: { rows: 1, pax: 6 },
    });
  });

  it("tidak menandai over jika kuota null", () => {
    const summary = summarizeSideQuotas([{ side: "groom", paxQuota: 10 }], {
      groom: null,
      bride: null,
    });
    expect(summary.groom.over).toBe(false);
    expect(summary.bride.over).toBe(false);
  });
});
