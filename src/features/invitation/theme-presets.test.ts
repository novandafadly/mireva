import { describe, expect, it } from "vitest";
import { INVITATION_TEMPLATE_LIST } from "@/invitation/templates";
import { validateCustomTheme } from "@/invitation/templates/theme";
import { extractInvitationMediaPaths, isHeicFile } from "./media";
import { accentPresetsForTemplate } from "./theme-presets";

const WEDDING_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_ID = "22222222-2222-4222-8222-222222222222";
const FILE_1 = "33333333-3333-4333-8333-333333333333";
const FILE_2 = "44444444-4444-4444-8444-444444444444";

describe("Studio accent presets", () => {
  it("semua preset warna aksen lolos validasi kontras AA pada semua 6 template", () => {
    for (const template of INVITATION_TEMPLATE_LIST) {
      const presets = accentPresetsForTemplate(template.key);
      expect(presets.length, template.key).toBeGreaterThanOrEqual(4);
      for (const preset of presets) {
        const result = validateCustomTheme(
          {
            accent: preset.accent,
            accentSoft: preset.accentSoft,
            pageBg: template.pageBg.toLowerCase(),
          },
          template,
        );
        expect(result.ok, `${template.key} + ${preset.id}`).toBe(true);
      }
    }
  });
});

describe("HEIC detection & orphan media extraction", () => {
  it("mendeteksi berkas HEIC/HEIF berdasarkan MIME atau ekstensi", () => {
    expect(isHeicFile({ name: "IMG_0001.HEIC", type: "" })).toBe(true);
    expect(isHeicFile({ name: "foto.heif", type: "image/heif" })).toBe(true);
    expect(isHeicFile({ name: "foto.jpg", type: "image/jpeg" })).toBe(false);
  });

  it("hanya mengekstrak path invitation-media milik wedding yang sama", () => {
    const base = "https://example.supabase.co/storage/v1/object/public/invitation-media";
    const sections = [
      {
        type: "hero",
        data: { coverImageUrl: `${base}/${WEDDING_ID}/cover/${FILE_1}.webp` },
      },
      {
        type: "couple",
        data: { partnerAPhotoUrl: `${base}/${WEDDING_ID}/partner-a/${FILE_1}.webp` },
      },
      {
        type: "gallery",
        data: {
          imageUrls: [
            `${base}/${WEDDING_ID}/gallery/${FILE_2}.webp?v=1`,
            `${base}/${OTHER_ID}/gallery/${FILE_2}.webp`,
            "https://cdn.example.com/external.jpg",
          ],
        },
      },
    ];
    expect(extractInvitationMediaPaths(sections, WEDDING_ID)).toEqual([
      `${WEDDING_ID}/cover/${FILE_1}.webp`,
      `${WEDDING_ID}/partner-a/${FILE_1}.webp`,
      `${WEDDING_ID}/gallery/${FILE_2}.webp`,
    ]);
  });
});
