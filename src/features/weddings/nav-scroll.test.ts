import { describe, expect, it } from "vitest";
import { EDGE_SHADOW_STYLE, scrollLeftToCenter } from "./nav-scroll";

describe("scrollLeftToCenter", () => {
  const base = { containerWidth: 360, scrollWidth: 1000 };

  it("menaruh tautan aktif di tengah", () => {
    expect(scrollLeftToCenter({ ...base, itemLeft: 500, itemWidth: 80 })).toBe(360);
  });

  it("tidak menggulir ke negatif untuk tautan pertama", () => {
    expect(scrollLeftToCenter({ ...base, itemLeft: 8, itemWidth: 80 })).toBe(0);
  });

  it("tidak melewati ujung kanan untuk tautan terakhir", () => {
    expect(scrollLeftToCenter({ ...base, itemLeft: 900, itemWidth: 90 })).toBe(640);
  });

  it("tidak menggulir bila semua muat", () => {
    expect(
      scrollLeftToCenter({ containerWidth: 360, scrollWidth: 300, itemLeft: 200, itemWidth: 80 }),
    ).toBe(0);
  });
});

describe("EDGE_SHADOW_STYLE", () => {
  it("memakai token warna, bukan warna tetap", () => {
    expect(EDGE_SHADOW_STYLE.backgroundImage).toContain("var(--foreground)");
    expect(EDGE_SHADOW_STYLE.backgroundImage).not.toMatch(/#[0-9a-f]{3,6}/i);
  });
});
