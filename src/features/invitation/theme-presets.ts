import { contrastRatio } from "@/features/moodboard/palette";
import { getInvitationTemplate } from "@/invitation/templates";

export type AccentPreset = {
  id: string;
  label: string;
  accent: string;
  accentSoft: string;
};

/**
 * Palet aksen kurasi aman kontras (AA) untuk Studio "Warna".
 * Setiap preset teruji lolos `validateCustomTheme` pada grup template masing-masing.
 */
export const LIGHT_ACCENT_PRESETS: readonly AccentPreset[] = [
  { id: "daun", label: "Hijau Botani", accent: "#2b5c49", accentSoft: "#e4efe9" },
  { id: "terakota", label: "Terakota", accent: "#a44e36", accentSoft: "#f5e2db" },
  { id: "marun", label: "Marun Adat", accent: "#7a2832", accentSoft: "#f3e4e5" },
  { id: "plum", label: "Plum Hangat", accent: "#5b234d", accentSoft: "#f4e7f1" },
  { id: "grafit", label: "Grafit", accent: "#262626", accentSoft: "#ebe9e4" },
];

export const DARK_ACCENT_PRESETS: readonly AccentPreset[] = [
  { id: "emas", label: "Emas Hangat", accent: "#e2be8d", accentSoft: "#2b231f" },
  { id: "mutiara", label: "Krem Mutiara", accent: "#e9dfd2", accentSoft: "#2d2621" },
  { id: "mawar", label: "Rose Gold", accent: "#e0a399", accentSoft: "#332120" },
  { id: "sage", label: "Sage Malam", accent: "#9ec4ae", accentSoft: "#1f2e25" },
];

export function accentPresetsForTemplate(templateKey: string): readonly AccentPreset[] {
  const tpl = getInvitationTemplate(templateKey);
  const isDark = contrastRatio("#ffffff", tpl.pageBg) > contrastRatio("#15110f", tpl.pageBg);
  return isDark ? DARK_ACCENT_PRESETS : LIGHT_ACCENT_PRESETS;
}
