import { themeSchema } from "@/features/moodboard/palette";
import type { InvitationTemplate } from "./index";

/**
 * Menimpa warna template dengan tema moodboard. Tema divalidasi ketat (hex saja)
 * karena nilainya masuk ke atribut style halaman publik; yang tidak sah diabaikan.
 */
export function applyThemeOverride(
  template: InvitationTemplate,
  theme: unknown,
): InvitationTemplate {
  const parsed = themeSchema.safeParse(theme);
  if (!parsed.success) return template;
  return { ...template, ...parsed.data };
}
