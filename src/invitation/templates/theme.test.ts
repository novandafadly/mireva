import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/features/moodboard/palette";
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
