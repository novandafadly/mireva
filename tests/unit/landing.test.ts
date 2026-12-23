import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import messages from "../../messages/id.json";

const css = readFileSync("src/app/globals.css", "utf8");
const MARKER = "/* === Halaman depan === */";
const landingCss = css.includes(MARKER) ? css.slice(css.indexOf(MARKER)) : "";

const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

function allStrings(node: unknown): string[] {
  if (typeof node === "string") return [node];
  if (Array.isArray(node)) return node.flatMap(allStrings);
  if (node && typeof node === "object") return Object.values(node).flatMap(allStrings);
  return [];
}

/** Rentang [awal, akhir) setiap blok `@media (prefers-reduced-motion: no-preference) { ... }`. */
function motionRanges(source: string): [number, number][] {
  const ranges: [number, number][] = [];
  const opener = /@media\s*\(prefers-reduced-motion:\s*no-preference\)\s*\{/g;
  for (const m of source.matchAll(opener)) {
    let depth = 1;
    let i = (m.index ?? 0) + m[0].length;
    while (i < source.length && depth > 0) {
      if (source[i] === "{") depth += 1;
      if (source[i] === "}") depth -= 1;
      i += 1;
    }
    ranges.push([m.index ?? 0, i]);
  }
  return ranges;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function editorialTokens(): Record<string, string> {
  const block = landingCss.match(/\.lp-editorial\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
  const tokens: Record<string, string> = {};
  for (const m of block.matchAll(/--(lp-[a-z0-9-]+):\s*([^;]+);/g)) tokens[m[1]] = m[2].trim();
  return tokens;
}

function editorialContrast(fg: string, bg: string): number {
  const tokens = editorialTokens();
  const [hi, lo] = [luminance(tokens[fg]!), luminance(tokens[bg]!)].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
}

describe("teks halaman depan (D-040)", () => {
  const home = messages.home;

  it("judul paling banyak tujuh kata dan kalimat pembuka paling banyak dua belas kata", () => {
    expect(words(home.headline)).toBeLessThanOrEqual(7);
    expect(words(home.lead)).toBeLessThanOrEqual(12);
    expect(`${home.headlineLine1} ${home.headlineLine2}`).toBe(home.headline);
  });

  it("tidak memuat angka karangan, klaim pengguna palsu, atau testimoni", () => {
    const text = allStrings(home).join(" ");
    expect(text).not.toMatch(/\d+\s?(%|\+|ribu|juta)\s*(pasangan|pengguna|tim|pernikahan)/i);
    expect(text).not.toMatch(/testimoni|ulasan|bintang|terbaik\s*#/i);
    expect(text).not.toMatch(/!/);
  });

  it("etalase template memuat enam tata letak termasuk Sinema Hangat dan nama netral Nusantara Klasik", () => {
    const keys = Object.keys(home.invitation.templates);
    expect(keys).toHaveLength(6);
    expect(home.invitation.templates.nusantara.name).toBe("Nusantara Klasik");
    expect(home.invitation.templates["sinema-hangat"].name).toBe("Sinema Hangat");
  });

  it("daftar FAQ berisi pertanyaan jujur tanpa janji menampung dana tamu", () => {
    expect(home.faq.items.length).toBeGreaterThanOrEqual(4);
    expect(home.heroReassurance).toMatch(/tidak pernah menampung/i);
  });
});

describe("gaya dan token editorial halaman depan (D-040)", () => {
  it("blok CSS halaman depan tersedia dengan token lokal .lp-editorial", () => {
    expect(landingCss).not.toBe("");
    expect(landingCss).toMatch(/\.lp-editorial\s*\{/);
  });

  const pairs: [string, string][] = [
    ["lp-ink", "lp-bg"],
    ["lp-ink-2", "lp-bg"],
    ["lp-ink-muted", "lp-bg"],
    ["lp-ink-muted", "lp-surface"],
    ["lp-accent-ink", "lp-bg"],
    ["lp-accent-ink", "lp-accent-soft"],
    ["lp-cta-fg", "lp-cta-bg"],
    ["lp-lime-ink", "lp-lime"],
    ["lp-lime", "lp-dark-panel"],
    ["lp-dark-ink", "lp-dark-panel"],
    ["lp-dark-muted", "lp-dark-surface"],
    ["lp-ok", "lp-ok-bg"],
    ["lp-warn", "lp-warn-bg"],
    ["lp-late", "lp-late-bg"],
    ["lp-komitmen", "lp-komitmen-bg"],
  ];

  it.each(pairs)("kontras %s di atas %s lolos WCAG AA 4.5:1", (fg, bg) => {
    expect(editorialContrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it("setiap animasi hanya hidup di bawah prefers-reduced-motion: no-preference", () => {
    const ranges = motionRanges(landingCss);
    expect(ranges.length).toBeGreaterThan(0);
    const inside = (index: number) => ranges.some(([a, b]) => index >= a && index < b);
    const outside = [...landingCss.matchAll(/\banimation(?:-[a-z]+)?\s*:/g)].filter(
      (m) => !inside(m.index ?? 0),
    );
    expect(outside.map((m) => landingCss.slice(m.index, (m.index ?? 0) + 40))).toEqual([]);
  });

  it("keyframes hanya menganimasikan transform dan opacity", () => {
    const frames = [...landingCss.matchAll(/@keyframes\s+[\w-]+\s*\{([\s\S]*?\n\s*\})\s*\}/g)];
    expect(frames.length).toBeGreaterThan(0);
    for (const frame of frames) {
      expect(frame[1]).not.toMatch(/\b(width|height|top|left|right|bottom|margin|padding)\s*:/);
    }
  });

  it("tidak memakai transition: all atau sisa kelas dekoratif lama", () => {
    expect(landingCss).not.toMatch(/transition(-property)?\s*:\s*all/);
    expect(landingCss).not.toMatch(/lp-(glow|float|marquee|mark)/);
  });

  it("hex literal hanya ada di definisi token .lp-editorial", () => {
    const afterEditorial = landingCss.slice(landingCss.indexOf("}") + 1);
    expect(afterEditorial).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe("berkas halaman depan (D-040)", () => {
  const chromeFiles = [
    "src/app/page.tsx",
    "src/features/landing/brand-mark.tsx",
    "src/features/landing/editorial-shell.tsx",
    "src/features/landing/mobile-nav.tsx",
    "src/features/landing/workspace-preview.tsx",
    "src/features/landing/connected-simulator.tsx",
    "src/features/landing/date-hook.tsx",
    "src/features/landing/date-hook-logic.ts",
    "src/features/landing/faq-list.tsx",
    "src/features/landing/scroll-motion.tsx",
  ];
  const sources = Object.fromEntries(chromeFiles.map((f) => [f, readFileSync(f, "utf8")]));

  it("komponen chrome tidak memakai warna hex literal, transition-all, atau ikon Heart dekoratif", () => {
    for (const [file, text] of Object.entries(sources)) {
      expect(text, file).not.toMatch(/#[0-9a-fA-F]{6}\b/);
      expect(text, file).not.toMatch(/transition-all/);
      expect(text, file).not.toMatch(/\bHeart\b/);
    }
  });

  it("hanya satu h1, akar overflow-x-clip, dan memakai Instrument Serif + preload hero + parallax", () => {
    const page = sources["src/app/page.tsx"];
    const shell = sources["src/features/landing/editorial-shell.tsx"];
    expect(page.match(/<h1\b/g)).toHaveLength(1);
    expect(page).toMatch(/overflow-x-clip/);
    expect(shell).toMatch(/Instrument_Serif/);
    expect(page).toMatch(/preload=\{true\}/);
    expect(page).toMatch(/\bunoptimized\b/);
    expect(page).toMatch(/lp-hero-parallax/);
    expect(shell).toMatch(/lp-scroll-progress/);
    expect(page).toMatch(/<ScrollMotion\s*\/>/);
  });

  it("memuat tautan konversi ke /daftar, transparansi /harga, dan halaman legal", () => {
    const combined = `${sources["src/app/page.tsx"]}\n${sources["src/features/landing/editorial-shell.tsx"]}`;
    expect(combined.match(/href="\/daftar"/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
    expect(combined.match(/href="\/harga"/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
    expect(combined).toMatch(/href="\/privasi"/);
    expect(combined).toMatch(/href="\/syarat"/);
    expect(combined).toMatch(/href="\/status"/);
  });
});
