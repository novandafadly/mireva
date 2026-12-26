import { z } from "zod";

export const hexSchema = z.string().regex(/^#[0-9a-f]{6}$/);

/** Tema undangan hasil moodboard. Hanya hex: nilai ini masuk ke atribut style publik. */
export const THEME_FONTS = ["serif", "sans"] as const;
export type ThemeFont = (typeof THEME_FONTS)[number];

export const themeSchema = z.strictObject({
  accent: hexSchema,
  accentSoft: hexSchema,
  pageBg: hexSchema,
  font: z.enum(THEME_FONTS).optional(),
});
export type InvitationTheme = z.infer<typeof themeSchema>;

type Rgb = [number, number, number];

function toHex([r, g, b]: Rgb): string {
  const part = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

function fromHex(hex: string): Rgb {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
}

function luminance(hex: string): number {
  const [r, g, b] = fromHex(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function saturation([r, g, b]: Rgb): number {
  const max = Math.max(r, g, b);
  return max === 0 ? 0 : (max - Math.min(r, g, b)) / max;
}

function distance(a: Rgb, b: Rgb): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/**
 * Warna dominan lewat kuantisasi 4 bit per kanal, lalu penggabungan warna yang
 * berdekatan. Input RGBA dari canvas yang sudah diperkecil. Murni dan deterministik.
 */
export function extractPalette(rgba: ArrayLike<number>, count = 5): string[] {
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    const key = ((rgba[i] >> 4) << 8) | ((rgba[i + 1] >> 4) << 4) | (rgba[i + 2] >> 4);
    const bucket = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    bucket.n += 1;
    bucket.r += rgba[i];
    bucket.g += rgba[i + 1];
    bucket.b += rgba[i + 2];
    buckets.set(key, bucket);
  }

  const ranked = [...buckets.values()]
    .sort((a, b) => b.n - a.n)
    .map((b): Rgb => [b.r / b.n, b.g / b.n, b.b / b.n]);

  const chosen: Rgb[] = [];
  for (const color of ranked) {
    if (chosen.every((existing) => distance(existing, color) > 48)) chosen.push(color);
    if (chosen.length >= count) break;
  }
  return chosen.map(toHex);
}

/** Warna template yang menjadi lawan kontras tema turunan. */
export type ThemeBase = { pageBg: string; cardBg: string; textPrimary: string };

const LIGHT_BASE: ThemeBase = { pageBg: "#ffffff", cardBg: "#ffffff", textPrimary: "#1c1c1c" };

/**
 * Menurunkan tema dari palet. Aksen paling jenuh disesuaikan sampai kontras 4.5:1 terhadap
 * kartu template: digelapkan di template terang, diterangkan di template gelap. Latar halaman
 * dan aksen lembut dicampur dari warna template sendiri supaya teks template tetap terbaca.
 */
export function deriveTheme(
  palette: readonly string[],
  base: ThemeBase = LIGHT_BASE,
): InvitationTheme {
  if (palette.length === 0) throw new Error("palette_empty");
  const colors = palette.map(fromHex);
  const picked = colors.reduce((best, c) => (saturation(c) > saturation(best) ? c : best));
  const dark = contrastRatio("#ffffff", base.pageBg) > contrastRatio("#15110f", base.pageBg);
  const toward: Rgb = dark ? [255, 255, 255] : [0, 0, 0];

  let accent = toHex(picked);
  const soft = (hex: string) =>
    dark
      ? toHex(mix(fromHex(base.pageBg), fromHex(hex), 0.12))
      : toHex(mix(fromHex(hex), [255, 255, 255], 0.88));
  for (
    let step = 0;
    step < 24 &&
    (contrastRatio(accent, base.cardBg) < 4.5 || contrastRatio(accent, soft(accent)) < 3);
    step++
  ) {
    accent = toHex(mix(fromHex(accent), toward, 0.12));
  }
  return {
    accent,
    accentSoft: soft(accent),
    pageBg: dark
      ? toHex(mix(fromHex(base.pageBg), fromHex(accent), 0.05))
      : toHex(mix(fromHex(accent), [255, 255, 255], 0.96)),
  };
}
