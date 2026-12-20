import { describe, expect, it } from "vitest";
import { BUDGET_TEMPLATE } from "@/templates/general";
import id from "../../../messages/id.json";
import {
  DEFAULT_ICON,
  ICON_GROUPS,
  ICON_KEYS,
  TEMPLATE_ICON,
  isIconKey,
  resolveCategoryIcon,
} from "./icons";
import { availablePresets, CATEGORY_PRESETS } from "./presets";

describe("daftar ikon", () => {
  it("kunci unik, huruf kecil, dan cocok dengan batas di database", () => {
    expect(new Set(ICON_KEYS).size).toBe(ICON_KEYS.length);
    for (const key of ICON_KEYS) {
      expect(key).toMatch(/^[a-z0-9-]+$/);
      expect(key.length).toBeLessThanOrEqual(40);
    }
  });

  it("ICON_KEYS adalah gabungan semua grup", () => {
    expect(ICON_GROUPS.flatMap((group) => [...group.icons])).toEqual([...ICON_KEYS]);
    expect(ICON_KEYS.length).toBeGreaterThanOrEqual(40);
  });

  it("setiap grup dan ikon punya teks bahasa Indonesia", () => {
    const labels = id.budget.icon as Record<string, string>;
    const groups = id.budget.iconGroup as Record<string, string>;
    for (const group of ICON_GROUPS) expect(groups[group.key], group.key).toBeTruthy();
    for (const key of ICON_KEYS) expect(labels[key], key).toBeTruthy();
  });

  it("isIconKey hanya menerima kunci terdaftar", () => {
    expect(isIconKey("bunga")).toBe(true);
    expect(isIconKey("tidak-ada")).toBe(false);
    expect(isIconKey("")).toBe(false);
  });
});

describe("resolveCategoryIcon", () => {
  it("memakai pilihan pengguna lebih dulu", () => {
    expect(resolveCategoryIcon({ icon: "gaun", templateKey: "catering" })).toBe("gaun");
  });

  it("jatuh ke ikon template, lalu ikon bawaan", () => {
    expect(resolveCategoryIcon({ icon: null, templateKey: "catering" })).toBe("katering");
    expect(resolveCategoryIcon({ icon: null, templateKey: null })).toBe(DEFAULT_ICON);
    expect(resolveCategoryIcon({ icon: null, templateKey: "tidak-dikenal" })).toBe(DEFAULT_ICON);
  });

  it("mengabaikan kunci ikon yang tidak terdaftar", () => {
    expect(resolveCategoryIcon({ icon: "usang", templateKey: "venue" })).toBe("gedung");
  });

  it("setiap kategori template punya ikon yang terdaftar", () => {
    for (const category of BUDGET_TEMPLATE) {
      const icon = TEMPLATE_ICON[category.key];
      expect(icon, category.key).toBeDefined();
      expect(isIconKey(icon!)).toBe(true);
    }
  });
});

describe("preset kategori", () => {
  it("nama unik dan semua ikonnya terdaftar", () => {
    const names = CATEGORY_PRESETS.map((preset) => preset.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
    for (const preset of CATEGORY_PRESETS) {
      expect(isIconKey(preset.icon), preset.name).toBe(true);
    }
  });

  it("nama dan usulan item muat di batas database", () => {
    for (const preset of CATEGORY_PRESETS) {
      expect(preset.name.length).toBeLessThanOrEqual(80);
      expect(preset.items.length).toBeGreaterThan(0);
      expect(preset.items.length).toBeLessThanOrEqual(12);
      expect(new Set(preset.items).size).toBe(preset.items.length);
      for (const item of preset.items) expect(item.length).toBeLessThanOrEqual(120);
    }
  });

  it("menyembunyikan preset yang namanya sudah ada, tanpa peduli huruf besar", () => {
    const all = availablePresets([]);
    expect(all).toHaveLength(CATEGORY_PRESETS.length);
    const first = CATEGORY_PRESETS[0]!;
    const rest = availablePresets([first.name.toUpperCase(), "Kategori sendiri"]);
    expect(rest.map((preset) => preset.key)).not.toContain(first.key);
    expect(rest).toHaveLength(CATEGORY_PRESETS.length - 1);
  });
});
