import { describe, expect, it } from "vitest";
import { applyThemeOverride, validateCustomTheme } from "./theme";
import { getInvitationTemplate } from "./index";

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
