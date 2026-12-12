import { describe, expect, it } from "vitest";
import { applyThemeOverride } from "./theme";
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
