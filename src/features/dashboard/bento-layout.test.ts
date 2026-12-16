import { describe, expect, it } from "vitest";
import { bentoTiles } from "./bento-layout";

const bool = [false, true];
const semua = bool.flatMap((budget) =>
  bool.flatMap((planning) =>
    bool.flatMap((guests) => bool.map((date) => ({ budget, planning, guests, date }))),
  ),
);

describe("bentoTiles", () => {
  it("urutan penuh: budget, pembayaran, hitung mundur, checklist, RSVP", () => {
    const tiles = bentoTiles({ budget: true, planning: true, guests: true, date: true });
    expect(tiles.map((t) => t.key)).toEqual([
      "budget",
      "payments",
      "countdown",
      "checklist",
      "rsvp",
    ]);
  });

  it("budget dan pembayaran selalu lebar", () => {
    const tiles = bentoTiles({ budget: true, planning: false, guests: false, date: false });
    expect(tiles).toEqual([
      { key: "budget", wide: true },
      { key: "payments", wide: true },
    ]);
  });

  it("tanpa izin atau tanggal, petak terkait tidak muncul", () => {
    expect(bentoTiles({ budget: false, planning: false, guests: false, date: false })).toEqual([]);
    const keys = bentoTiles({ budget: false, planning: true, guests: false, date: true }).map(
      (t) => t.key,
    );
    expect(keys).toEqual(["countdown", "checklist"]);
  });

  it.each(semua)("tidak ada lubang di grid 2 kolom untuk %o", (has) => {
    let col = 0;
    for (const tile of bentoTiles(has)) {
      if (tile.wide) {
        expect(col).toBe(0);
      } else {
        col = (col + 1) % 2;
      }
    }
    expect(col).toBe(0);
  });
});
