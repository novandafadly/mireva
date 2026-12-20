import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { computeDatePlan } from "@/features/landing/date-hook-logic";

const read = (path: string) => readFileSync(path, "utf8");

describe("logika date hook beranda (Paket 2)", () => {
  const TODAY = "2026-12-20";

  it("mengembalikan tahap flexible untuk tanggal kosong atau belum pasti", () => {
    expect(computeDatePlan("", TODAY)).toEqual({
      kind: "unknown",
      daysLeft: null,
      stageKey: "flexible",
    });
    expect(computeDatePlan("unknown", TODAY)).toEqual({
      kind: "unknown",
      daysLeft: null,
      stageKey: "flexible",
    });
  });

  it("menghitung selisih hari dan memetakan tahap perencanaan dengan benar", () => {
    expect(computeDatePlan("2026-12-20", TODAY)).toEqual({
      kind: "today",
      daysLeft: 0,
      stageKey: "finalMonth",
    });
    expect(computeDatePlan("2027-01-10", TODAY)).toEqual({
      kind: "upcoming",
      daysLeft: 21,
      stageKey: "finalMonth",
    });
    expect(computeDatePlan("2027-03-14", TODAY)).toEqual({
      kind: "upcoming",
      daysLeft: 84,
      stageKey: "threeMonths",
    });
    expect(computeDatePlan("2027-06-01", TODAY)).toEqual({
      kind: "upcoming",
      daysLeft: 163,
      stageKey: "sixMonths",
    });
    expect(computeDatePlan("2027-10-10", TODAY)).toEqual({
      kind: "upcoming",
      daysLeft: 294,
      stageKey: "longTerm",
    });
  });

  it("menangani tanggal lewat dan input tidak valid tanpa NaN", () => {
    expect(computeDatePlan("2026-12-01", TODAY)).toEqual({
      kind: "past",
      daysLeft: 0,
      stageKey: "finalMonth",
    });
    expect(computeDatePlan("bukan-tanggal", TODAY)).toEqual({
      kind: "unknown",
      daysLeft: null,
      stageKey: "flexible",
    });
  });
});

describe("peningkatan editorial dan interaktivitas (Paket 2)", () => {
  it("komponen DateHook tersedia dan dipakai di halaman depan", () => {
    expect(existsSync("src/features/landing/date-hook.tsx")).toBe(true);
    const home = read("src/app/page.tsx");
    expect(home).toContain("DateHook");
    expect(home).toContain("trustLabel");
  });

  it("bagian perbandingan ringkas alat terpisah vs satu meja tersedia di halaman depan", () => {
    const home = read("src/app/page.tsx");
    expect(home).toContain("comparison.rows");
    expect(home).toContain('id="perbandingan"');
  });

  it("simulator memakai tween numerik halus yang menghormati prefers-reduced-motion", () => {
    const sim = read("src/features/landing/connected-simulator.tsx");
    expect(sim).toMatch(/useTweenedNumber/);
    expect(sim).toMatch(/prefers-reduced-motion/);
  });

  it("navigasi atas mendukung indikator seksi aktif via IntersectionObserver", () => {
    const motion = read("src/features/landing/scroll-motion.tsx");
    const shell = read("src/features/landing/editorial-shell.tsx");
    expect(motion).toMatch(/IntersectionObserver/);
    expect(motion).toMatch(/dataset\.active/);
    expect(shell).toMatch(/data-nav-section/);
  });

  it("lima pratinjau template memiliki variasi tata letak bingkai berbeda", () => {
    const showcase = read("src/features/landing/template-showcase.tsx");
    expect(showcase).toContain("frameVariant");
    expect(showcase).toContain("rounded-t-full");
    expect(showcase).toContain("grayscale");
    expect(showcase).toContain("double");
  });
});
