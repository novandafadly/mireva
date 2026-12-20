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

describe("teks halaman depan", () => {
  const home = messages.home;

  it("judul tidak lebih dari tujuh kata dan satu kalimat pembuka tidak lebih dari dua belas kata", () => {
    expect(words(home.headline.replace(/<\/?\w+>/g, ""))).toBeLessThanOrEqual(7);
    expect(words(home.lead)).toBeLessThanOrEqual(12);
  });

  it("seluruh halaman memuat paling banyak 450 kata", () => {
    const total = allStrings(home).reduce((sum, s) => sum + words(s), 0);
    expect(total).toBeLessThanOrEqual(450);
  });

  it("judul menandai kata yang digarisbawahi dengan <mark>", () => {
    expect(home.headline).toMatch(/<mark>[^<]+<\/mark>/);
  });

  it("tidak ada angka karangan atau ulasan palsu di bagian fitur", () => {
    const fitur = allStrings(home.features).join(" ");
    expect(fitur).not.toMatch(/\d+\s?(%|\+|ribu|juta|pasangan|pengguna)/i);
    expect(fitur).not.toMatch(/testimoni|ulasan|bintang/i);
  });

  it("daftar modul untuk pita berjalan terisi", () => {
    expect(home.modules.length).toBeGreaterThanOrEqual(8);
  });
});

describe("gaya halaman depan", () => {
  it("blok CSS halaman depan ada", () => {
    expect(landingCss).not.toBe("");
  });

  it("setiap animasi hanya hidup di bawah prefers-reduced-motion: no-preference", () => {
    const ranges = motionRanges(landingCss);
    expect(ranges.length).toBeGreaterThan(0);
    const di = (index: number) => ranges.some(([a, b]) => index >= a && index < b);
    const luar = [...landingCss.matchAll(/\banimation(?:-[a-z]+)?\s*:/g)].filter(
      (m) => !di(m.index ?? 0),
    );
    expect(luar.map((m) => landingCss.slice(m.index, (m.index ?? 0) + 40))).toEqual([]);
  });

  it("keyframes hanya menganimasikan transform dan opacity", () => {
    const frames = [...landingCss.matchAll(/@keyframes\s+[\w-]+\s*\{([\s\S]*?\n\s*\})\s*\}/g)];
    expect(frames.length).toBeGreaterThan(0);
    for (const frame of frames) {
      expect(frame[1]).not.toMatch(/\b(width|height|top|left|right|bottom|margin|padding)\s*:/);
    }
  });

  it("tidak memakai transition: all", () => {
    expect(landingCss).not.toMatch(/transition(-property)?\s*:\s*all/);
  });

  it("warna di blok halaman depan hanya lewat token", () => {
    expect(landingCss).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(landingCss).not.toMatch(/\b(rgb|rgba|hsl|hsla)\(/);
  });

  it("pita berjalan jadi daftar biasa bila gerak dikurangi", () => {
    expect(landingCss).toMatch(/\.lp-marquee-copy\s*\{[^}]*display:\s*none/);
  });
});

describe("berkas halaman depan", () => {
  const files = [
    "src/app/page.tsx",
    "src/features/landing/hero-stage.tsx",
    "src/features/landing/feature-bento.tsx",
    "src/features/landing/module-marquee.tsx",
  ];
  const sources = Object.fromEntries(files.map((f) => [f, readFileSync(f, "utf8")]));

  it("tidak ada warna hex atau transition-all", () => {
    for (const [file, text] of Object.entries(sources)) {
      expect(text, file).not.toMatch(/#[0-9a-fA-F]{6}\b/);
      expect(text, file).not.toMatch(/transition-all/);
    }
  });

  it("hanya satu h1 dan akar halaman menahan overflow-x dengan clip", () => {
    const page = sources["src/app/page.tsx"];
    expect(page.match(/<h1\b/g)).toHaveLength(1);
    expect(page).toMatch(/overflow-x-clip/);
  });

  it("salinan kedua pita berjalan disembunyikan dari pembaca layar", () => {
    const marquee = sources["src/features/landing/module-marquee.tsx"];
    expect(marquee).toMatch(/aria-hidden=\{hidden \? "true" : undefined\}/);
    expect(marquee).toMatch(/className="lp-marquee-copy"\s+hidden/);
  });

  it("dua ajakan daftar: di hero dan di penutup", () => {
    const page = sources["src/app/page.tsx"];
    expect(page.match(/href="\/daftar"/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
  });
});
