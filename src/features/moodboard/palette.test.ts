import { describe, expect, it } from "vitest";
import { contrastRatio, deriveTheme, extractPalette, hexSchema, themeSchema } from "./palette";

function pixels(blocks: { rgb: [number, number, number]; count: number; alpha?: number }[]) {
  const out: number[] = [];
  for (const block of blocks) {
    for (let i = 0; i < block.count; i++) out.push(...block.rgb, block.alpha ?? 255);
  }
  return Uint8ClampedArray.from(out);
}

describe("extractPalette", () => {
  it("mengurutkan warna dominan dari yang terbanyak", () => {
    const palette = extractPalette(
      pixels([
        { rgb: [200, 30, 30], count: 600 },
        { rgb: [30, 30, 200], count: 300 },
        { rgb: [30, 200, 30], count: 100 },
      ]),
      3,
    );
    expect(palette).toHaveLength(3);
    expect(palette[0]).toMatch(/^#c[0-9a-f]2[0-9a-f]2[0-9a-f]$|^#[c-d]/i);
    expect(palette[0]).not.toBe(palette[1]);
  });

  it("menggabungkan warna yang nyaris sama dan mengabaikan piksel transparan", () => {
    const palette = extractPalette(
      pixels([
        { rgb: [100, 100, 100], count: 500 },
        { rgb: [102, 99, 101], count: 500 },
        { rgb: [255, 0, 0], count: 5000, alpha: 0 },
      ]),
      5,
    );
    expect(palette).toHaveLength(1);
  });

  it("mengembalikan array kosong untuk gambar kosong", () => {
    expect(extractPalette(new Uint8ClampedArray(), 5)).toEqual([]);
  });

  it("selalu menghasilkan hex huruf kecil yang sah", () => {
    const palette = extractPalette(pixels([{ rgb: [12, 200, 99], count: 50 }]), 5);
    for (const color of palette) expect(hexSchema.safeParse(color).success).toBe(true);
  });
});

describe("deriveTheme", () => {
  it("menjamin kontras aksen terhadap latar kartu putih minimal 4.5", () => {
    for (const palette of [["#ffd1dc"], ["#f7e08a", "#fafafa"], ["#0a3d62"], ["#e84393"]]) {
      const theme = deriveTheme(palette);
      expect(contrastRatio(theme.accent, "#ffffff")).toBeGreaterThanOrEqual(4.5);
      expect(themeSchema.safeParse(theme).success).toBe(true);
    }
  });

  it("memberi latar halaman sangat terang agar teks tetap terbaca", () => {
    const theme = deriveTheme(["#0a3d62", "#222222"]);
    expect(contrastRatio("#1c1c1c", theme.pageBg)).toBeGreaterThanOrEqual(7);
  });

  it("menolak palet kosong", () => {
    expect(() => deriveTheme([])).toThrow();
  });
});

describe("themeSchema", () => {
  it("hanya menerima hex #rrggbb dan menolak kunci tak dikenal", () => {
    expect(
      themeSchema.safeParse({ accent: "#112233", accentSoft: "#eeeeee", pageBg: "#fafafa" })
        .success,
    ).toBe(true);
    expect(
      themeSchema.safeParse({ accent: "red", accentSoft: "#eeeeee", pageBg: "#fafafa" }).success,
    ).toBe(false);
    expect(
      themeSchema.safeParse({ accent: "#112233", accentSoft: "#eeeeee", pageBg: "#fafafa", x: 1 })
        .success,
    ).toBe(false);
    expect(
      themeSchema.safeParse({
        accent: "url(javascript:1)",
        accentSoft: "#eeeeee",
        pageBg: "#fafafa",
      }).success,
    ).toBe(false);
  });
});
