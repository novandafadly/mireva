import { describe, expect, it } from "vitest";
import { categoryColor, compactRupiah } from "./category-colors";

describe("compactRupiah", () => {
  it("menulis juta dengan koma desimal", () => {
    expect(compactRupiah(120_000_000)).toBe("120 jt");
    expect(compactRupiah(48_300_000)).toBe("48,3 jt");
  });
});

describe("categoryColor", () => {
  it("berputar bila kategori lebih banyak dari warna", () => {
    expect(categoryColor(6)).toBe(categoryColor(0));
  });
});
