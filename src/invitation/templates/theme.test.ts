import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/features/moodboard/palette";
import { deriveTheme } from "@/features/moodboard/palette";
import { applyThemeOverride, guestPageThemeVars, validateCustomTheme } from "./theme";
import { getInvitationTemplate, TEMPLATE_KEYS } from "./index";

const base = getInvitationTemplate("kertas-klasik");

describe("applyThemeOverride", () => {
  it("menimpa aksen, aksen lembut, dan latar dari tema sah", () => {
    const result = applyThemeOverride(base, {
      accent: "#112233",
      accentSoft: "#eef1f5",
      pageBg: "#f8f9fb",
    });
    expect(result.accent).toBe("#112233");
    expect(result.accentSoft).toBe("#eef1f5");
    expect(result.pageBg).toBe("#f8f9fb");
    expect(result.cardBg).toBe(base.cardBg);
    expect(result.textPrimary).toBe(base.textPrimary);
  });

  it("mengabaikan tema kosong, rusak, atau berisi nilai bukan hex (anti injeksi style)", () => {
    expect(applyThemeOverride(base, {})).toEqual(base);
    expect(applyThemeOverride(base, null)).toEqual(base);
    expect(
      applyThemeOverride(base, {
        accent: "red;background:url(x)",
        accentSoft: "#eef1f5",
        pageBg: "#f8f9fb",
      }),
    ).toEqual(base);
    expect(applyThemeOverride(base, { accent: "#112233" })).toEqual(base);
  });
});

describe("tema font kustom", () => {
  const colors = { accent: "#112233", accentSoft: "#eef1f5", pageBg: "#f8f9fb" };

  it("mengganti kelas font judul dari daftar putih", () => {
    expect(applyThemeOverride(base, { ...colors, font: "sans" }).fontClass).toBe("font-sans");
    expect(applyThemeOverride(base, { ...colors, font: "serif" }).fontClass).toBe("font-heading");
  });

  it("tanpa font, kelas font template tidak berubah", () => {
    expect(applyThemeOverride(base, colors).fontClass).toBe(base.fontClass);
  });

  it("menolak nama font di luar daftar putih (anti injeksi class)", () => {
    expect(applyThemeOverride(base, { ...colors, font: "x; evil" })).toEqual(base);
  });
});

describe("validateCustomTheme", () => {
  const ok = { accent: "#1f4d3a", accentSoft: "#e6efe9", pageBg: "#f7faf8" };

  it("menerima tema dengan kontras cukup", () => {
    expect(validateCustomTheme(ok, base)).toEqual({ ok: true, theme: ok });
  });

  it("menolak aksen terlalu terang di atas kartu putih", () => {
    expect(validateCustomTheme({ ...ok, accent: "#f5d742" }, base)).toEqual({
      ok: false,
      error: "lowContrast",
    });
  });

  it("menolak latar halaman terlalu gelap untuk teks template", () => {
    expect(validateCustomTheme({ ...ok, pageBg: "#101010" }, base)).toEqual({
      ok: false,
      error: "lowContrast",
    });
  });

  it("menolak bentuk tidak sah", () => {
    expect(validateCustomTheme({ accent: "red" }, base)).toEqual({
      ok: false,
      error: "invalidInput",
    });
  });
});

describe("guestPageThemeVars", () => {
  it.each(TEMPLATE_KEYS)("template %s lolos kontras AA 4.5:1 di halaman tamu", (key) => {
    const { vars, onAccent } = guestPageThemeVars(key);
    expect(contrastRatio(vars["--foreground"], vars["--background"])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(vars["--foreground"], vars["--card"])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(vars["--muted-foreground"], vars["--card"])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(vars["--muted-foreground"], vars["--muted"])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(onAccent, vars["--primary"])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(vars["--brand-text"], vars["--card"])).toBeGreaterThanOrEqual(4.5);
  });

  it("sinema-hangat memakai mode gelap dan teks gelap di atas aksen emas", () => {
    const result = guestPageThemeVars("sinema-hangat");
    expect(result.isDark).toBe(true);
    expect(result.onAccent).toBe("#15110f");
    expect(result.vars["--primary-foreground"]).toBe("#15110f");
  });

  it("menerapkan override tema kustom sah pada halaman tamu", () => {
    const result = guestPageThemeVars("daun-botani", {
      accent: "#7a2832",
      accentSoft: "#f3e4e5",
      pageBg: "#faf4ee",
      font: "sans",
    });
    expect(result.vars["--primary"]).toBe("#7a2832");
    expect(result.vars["--muted"]).toBe("#f3e4e5");
    expect(result.vars["--background"]).toBe("#faf4ee");
    expect(result.template.fontClass).toBe("font-sans");
    expect(result.isDark).toBe(false);
    expect(result.onAccent).toBe("#ffffff");
  });
});

describe("tema turunan dan override per template", () => {
  const palettes = [
    ["#ffd1dc"],
    ["#f7e08a", "#fafafa"],
    ["#0a3d62"],
    ["#e84393"],
    ["#111111"],
    ["#ffffff"],
    ["#2e5a44", "#e2be8d"],
    ["#a44e36"],
  ];

  it("deriveTheme lolos validateCustomTheme dan teks terbaca di setiap palet kali enam template", () => {
    for (const key of TEMPLATE_KEYS) {
      const template = getInvitationTemplate(key);
      for (const palette of palettes) {
        const theme = deriveTheme(palette, template);
        expect(validateCustomTheme(theme, template).ok, `${key} ${palette.join(",")}`).toBe(true);
        expect(contrastRatio(template.textPrimary, theme.pageBg)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(theme.accent, template.cardBg)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(theme.accent, theme.accentSoft)).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("mengabaikan warna yang tidak terbaca di template aktif tetapi tetap memakai font", () => {
    const dark = getInvitationTemplate("sinema-hangat");
    const lightTheme = { accent: "#2e5a44", accentSoft: "#e7f0eb", pageBg: "#faf7f2" };
    const result = applyThemeOverride(dark, { ...lightTheme, font: "sans" });
    expect(result.pageBg).toBe(dark.pageBg);
    expect(result.accent).toBe(dark.accent);
    expect(result.fontClass).toBe("font-sans");
    expect(applyThemeOverride(dark, lightTheme)).toEqual(dark);
  });

  it("tetap menerapkan warna yang terbaca", () => {
    const template = getInvitationTemplate("sinema-hangat");
    const theme = deriveTheme(["#0a3d62"], template);
    const result = applyThemeOverride(template, theme);
    expect(result.accent).toBe(theme.accent);
    expect(result.pageBg).toBe(theme.pageBg);
  });
});
