import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { hasArabicScript, splitQuoteLines } from "@/invitation/shared/arabic";
import {
  getInvitationTemplate,
  isPremiumTemplate,
  PREMIUM_TEMPLATE_KEYS,
  TEMPLATE_KEYS,
} from "@/invitation/templates";

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("deteksi kutipan Arab otomatis (D-041)", () => {
  it("mengenali aksara Arab dan mengabaikan teks Latin atau kosong", () => {
    expect(hasArabicScript("وَمِنْ آيَاتِهِ أَنْ خَلَقَ")).toBe(true);
    expect(hasArabicScript("Semoga berbahagia selamanya.")).toBe(false);
    expect(hasArabicScript("")).toBe(false);
    expect(hasArabicScript("   ")).toBe(false);
  });

  it("memisahkan baris campuran Arab dan terjemahan Latin secara akurat", () => {
    const lines = splitQuoteLines("\nبِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ\n\nDengan menyebut nama Tuhan.\n");
    expect(lines).toEqual([
      { text: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", isArabic: true },
      { text: "Dengan menyebut nama Tuhan.", isArabic: false },
    ]);
    expect(splitQuoteLines("   \n  ")).toEqual([]);
  });
});

describe("template premium sinema-hangat & paritas migrasi", () => {
  it("terdaftar sebagai template premium dengan kontras WCAG AA", () => {
    expect(TEMPLATE_KEYS).toContain("sinema-hangat");
    expect(PREMIUM_TEMPLATE_KEYS).toContain("sinema-hangat");
    expect(isPremiumTemplate("sinema-hangat")).toBe(true);

    const tpl = getInvitationTemplate("sinema-hangat");
    expect(tpl.key).toBe("sinema-hangat");
    expect(contrast(tpl.textPrimary, tpl.pageBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tpl.textPrimary, tpl.cardBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tpl.textMuted, tpl.pageBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tpl.textMuted, tpl.cardBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tpl.pageBg, tpl.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tpl.accent, tpl.accentSoft)).toBeGreaterThanOrEqual(4.5);
  });

  it("selaras dengan CHECK constraint dan trigger invitations_premium_guard di migrasi terbaru", () => {
    const sql = readFileSync(
      "supabase/migrations/20261221000100_add_sinema_hangat_template.sql",
      "utf8",
    );
    const checkMatch = /check \(template_key in \(([^)]*)\)\)/i.exec(sql);
    const checkKeys = [...(checkMatch?.[1] ?? "").matchAll(/'([a-z-]+)'/g)].map((m) => m[1]);
    expect([...checkKeys].sort()).toEqual([...TEMPLATE_KEYS].sort());

    const guardMatch = /new\.template_key in \(([^)]*)\)/i.exec(sql);
    const guardKeys = [...(guardMatch?.[1] ?? "").matchAll(/'([a-z-]+)'/g)].map((m) => m[1]);
    expect([...guardKeys].sort()).toEqual([...PREMIUM_TEMPLATE_KEYS].sort());
  });
});

describe("integrasi sinema-hangat & penyelarasan GuestEssentials", () => {
  it("halaman /u/[slug] meneruskan template ke GuestEssentials", () => {
    const page = readFileSync("src/app/u/[slug]/page.tsx", "utf8");
    expect(page).toMatch(/<GuestEssentials[\s\S]*template=\{template\}/);

    const css = readFileSync("src/invitation/shared/shared.css", "utf8");
    expect(css).toContain(":where(.iv-essentials)");
    expect(css).toContain("--iv-ess-");
  });

  it("menjaga gerak di reduced-motion, font Arab tanpa preload paksa, dan kompatibilitas webview", () => {
    const css = readFileSync("src/invitation/sinema-hangat/sinema.css", "utf8");
    expect(css).toContain("prefers-reduced-motion: no-preference");
    expect(css).not.toContain("transition: all");

    const fonts = readFileSync("src/invitation/sinema-hangat/fonts.ts", "utf8");
    expect(fonts).toContain("Amiri");
    expect(fonts).toContain("preload: false");

    const tabs = readFileSync("src/invitation/sinema-hangat/session-tabs.tsx", "utf8");
    expect(tabs).toContain("copyText");
    expect(tabs).toContain('role="tablist"');

    const view = readFileSync("src/invitation/sinema-hangat/view.tsx", "utf8");
    expect(view).toContain("splitQuoteLines");
    expect(view).toContain('dir="rtl"');
    expect(view).toContain("startOpen={isPreview && !previewCover}");
    expect(view).not.toContain("transition-all");
  });
});
