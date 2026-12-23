import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");

function rootTokens(): Record<string, string> {
  const block = css.match(/:root\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
  const tokens: Record<string, string> = {};
  for (const m of block.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) tokens[m[1]] = m[2].trim();
  return tokens;
}

function resolve(name: string, seen = new Set<string>()): string {
  const value = rootTokens()[name];
  if (value === undefined) throw new Error(`token --${name} tidak ada di :root`);
  const ref = value.match(/^var\(--([a-z0-9-]+)\)$/);
  if (!ref) return value.toLowerCase();
  if (seen.has(name)) throw new Error(`token --${name} berputar`);
  return resolve(ref[1], seen.add(name));
}

function luminance(hex: string): number {
  if (!/^#[0-9a-f]{6}$/.test(hex)) throw new Error(`bukan hex 6 digit: ${hex}`);
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(fg: string, bg: string): number {
  const [hi, lo] = [luminance(resolve(fg)), luminance(resolve(bg))].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(tsx?|css|svg)$/.test(name) ? [path] : [];
  });
}

describe("token warna terpadu Plum, Cream & Lime (D-042)", () => {
  const teks: [string, string][] = [
    ["foreground", "background"],
    ["foreground", "card"],
    ["foreground", "muted"],
    ["foreground", "lime"],
    ["muted-foreground", "background"],
    ["muted-foreground", "card"],
    ["muted-foreground", "muted"],
    ["primary-foreground", "primary"],
    ["primary-foreground", "nav"],
    ["brand-text", "background"],
    ["brand-text", "card"],
    ["brand-text", "muted"],
    ["nav-text", "nav"],
    ["nav-label", "nav"],
    ["lime", "nav"],
    ["nav-active-foreground", "nav-active"],
    ["foreground", "tile-peach"],
    ["foreground", "tile-purple"],
    ["foreground", "tile-yellow"],
    ["muted-foreground", "tile-peach"],
    ["muted-foreground", "tile-purple"],
    ["muted-foreground", "tile-yellow"],
    ["ok", "ok-wash"],
    ["late", "late-wash"],
    ["late", "tile-yellow"],
    ["soon", "soon-wash"],
    ["komitmen", "komitmen-wash"],
  ];
  it.each(teks)("teks %s di atas %s lolos AA 4.5:1", (fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  const kontrol: [string, string][] = [
    ["input", "card"],
    ["input", "background"],
  ];
  it.each(kontrol)("batas kontrol %s di atas %s lolos 3:1", (fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(3);
  });

  it.each([0.05, 0.1, 0.15])("teks merek terbaca di atas tint primary %s", (alpha) => {
    const campur = (bg: string) => {
      const [f, b] = [resolve("primary"), resolve(bg)];
      const ch = (i: number) =>
        Math.round(
          parseInt(f.slice(i, i + 2), 16) * alpha + parseInt(b.slice(i, i + 2), 16) * (1 - alpha),
        );
      return `#${[1, 3, 5].map((i) => ch(i).toString(16).padStart(2, "0")).join("")}`;
    };
    for (const bg of ["card", "background"]) {
      const [hi, lo] = [luminance(resolve("brand-text")), luminance(campur(bg))].sort(
        (a, b) => b - a,
      );
      expect((hi + 0.05) / (lo + 0.05)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("teks berwarna merek memakai text-brand-text, bukan text-primary", () => {
    const sisa = sourceFiles("src").filter((f) =>
      /\btext-primary(?![-\w])/.test(readFileSync(f, "utf8")),
    );
    expect(sisa).toEqual([]);
  });

  it("merek memakai plum gelap, latar cream, dan aksen lime", () => {
    expect(resolve("primary")).toBe("#2e0b22");
    expect(resolve("background")).toBe("#fcf8f2");
    expect(resolve("lime")).toBe("#e4f56b");
  });
});

describe("tipografi dan sisa tema lama", () => {
  it("judul memakai Instrument Serif, bukan Fraunces", () => {
    expect(css).toMatch(/--font-heading:\s*var\(--font-instrument-serif\)/);
    expect(readFileSync("src/app/layout.tsx", "utf8")).toMatch(/Instrument_Serif/);
    expect(readFileSync("src/app/layout.tsx", "utf8")).not.toMatch(/Fraunces/);
  });

  it("tidak ada lagi warna hijau lama atau token green di antarmuka aplikasi", () => {
    // Warna aksen template undangan adalah data produk, bukan tema aplikasi.
    // final-report.ts menggambar PDF laporan dengan palet sendiri.
    const dikecualikan = ["src/invitation/templates", "src/features/weddings/final-report.ts"];
    const sisa = sourceFiles("src").filter((f) => {
      if (dikecualikan.some((d) => f.replaceAll("\\", "/").startsWith(d))) return false;
      const isi = readFileSync(f, "utf8");
      return /2E5A44|--green|bg-green|text-green|border-green|ring-green|from-green/i.test(isi);
    });
    expect(sisa).toEqual([]);
  });

  it("warna tema PWA sama dengan warna nav", () => {
    const nav = resolve("nav");
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    const manifest = readFileSync("src/app/manifest.ts", "utf8");
    expect(layout.match(/themeColor:\s*"(#[0-9a-fA-F]{6})"/)?.[1]?.toLowerCase()).toBe(nav);
    expect(manifest.match(/theme_color:\s*"(#[0-9a-fA-F]{6})"/)?.[1]?.toLowerCase()).toBe(nav);
    expect(manifest.match(/background_color:\s*"(#[0-9a-fA-F]{6})"/)?.[1]?.toLowerCase()).toBe(
      resolve("background"),
    );
  });
});
