import { contrastRatio, themeSchema, type InvitationTheme } from "@/features/moodboard/palette";
import type { InvitationTemplate } from "./index";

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
  return { ...template, ...colors, ...(font ? { fontClass: FONT_CLASS[font] } : {}) };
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
