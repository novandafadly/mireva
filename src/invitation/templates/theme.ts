import type { CSSProperties } from "react";
import { contrastRatio, themeSchema, type InvitationTheme } from "@/features/moodboard/palette";
import { getInvitationTemplate, type InvitationTemplate } from "./index";

/** Literal class names so Tailwind keeps them; user input only ever picks a key. */
const FONT_CLASS = { serif: "font-heading", sans: "font-sans" } as const;

/**
 * Menimpa warna dan font template dengan tema kustom. Tema divalidasi ketat (hex dan
 * font daftar putih) karena nilainya masuk ke atribut style halaman publik; yang tidak sah diabaikan.
 */
export function applyThemeOverride(
  template: InvitationTemplate,
  theme: unknown,
): InvitationTemplate {
  const parsed = themeSchema.safeParse(theme);
  if (!parsed.success) return template;
  const { font, ...colors } = parsed.data;
  const fontPart = font ? { fontClass: FONT_CLASS[font] } : {};
  // Warna yang tidak terbaca di template aktif (mis. tema terang di template gelap) diabaikan,
  // tetapi pilihan font tetap dipakai.
  if (!validateCustomTheme(parsed.data, template).ok) return { ...template, ...fontPart };
  return { ...template, ...colors, ...fontPart };
}

export type CustomThemeResult =
  { ok: true; theme: InvitationTheme } | { ok: false; error: "invalidInput" | "lowContrast" };

/**
 * Aturan kontras untuk tema yang diketik manual: aksen terbaca di permukaan kartu template (4.5:1)
 * dan di atas aksen lembut (3:1), serta teks template terbaca di latar halaman (4.5:1).
 */
export function validateCustomTheme(
  input: unknown,
  template: InvitationTemplate,
): CustomThemeResult {
  const parsed = themeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalidInput" };
  const theme = parsed.data;
  const readable =
    contrastRatio(theme.accent, template.cardBg) >= 4.5 &&
    contrastRatio(theme.accent, theme.accentSoft) >= 3 &&
    contrastRatio(template.textPrimary, theme.pageBg) >= 4.5;
  return readable ? { ok: true, theme } : { ok: false, error: "lowContrast" };
}

export type GuestPageTheme = {
  template: InvitationTemplate;
  vars: CSSProperties & Record<`--${string}`, string>;
  onAccent: "#ffffff" | "#15110f";
  isDark: boolean;
};

/**
 * Memetakan template undangan aktif (beserta tema kustom tervalidasi) ke CSS variable
 * Tailwind agar halaman tamu pendamping (/u/[slug]/kado dan /album) selaras dengan undangan.
 */
export function guestPageThemeVars(templateKey: string, theme?: unknown): GuestPageTheme {
  const template = applyThemeOverride(getInvitationTemplate(templateKey), theme);
  const onAccent =
    contrastRatio("#ffffff", template.accent) >= contrastRatio("#15110f", template.accent)
      ? "#ffffff"
      : "#15110f";
  const isDark =
    contrastRatio("#ffffff", template.pageBg) > contrastRatio("#15110f", template.pageBg);

  return {
    template,
    onAccent,
    isDark,
    vars: {
      "--background": template.pageBg,
      "--foreground": template.textPrimary,
      "--card": template.cardBg,
      "--card-foreground": template.textPrimary,
      "--popover": template.cardBg,
      "--popover-foreground": template.textPrimary,
      "--muted": template.accentSoft,
      "--muted-foreground": template.textMuted,
      "--secondary": template.accentSoft,
      "--secondary-foreground": template.textPrimary,
      "--accent": template.accentSoft,
      "--accent-foreground": template.textPrimary,
      "--primary": template.accent,
      "--primary-foreground": onAccent,
      "--brand-text": template.accent,
      "--border": template.border,
      "--line-2": template.border,
      "--input": isDark ? "#736357" : "#857870",
      "--ring": template.accent,
      "--track": template.accentSoft,
      "--late": isDark ? "#fca5a5" : "#9b142c",
      "--late-wash": isDark ? "#3f1d24" : "#fde2e6",
      "--ok": isDark ? "#86efac" : "#165e32",
      "--ok-wash": isDark ? "#173322" : "#d4f7d8",
      "--soon": isDark ? "#fde047" : "#6e4b00",
      "--soon-wash": isDark ? "#3b2f0b" : "#fff2b8",
    },
  };
}
