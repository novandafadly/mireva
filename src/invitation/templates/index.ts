export const TEMPLATE_KEYS = [
  "kertas-klasik",
  "daun-botani",
  "senja-terakota",
  "minimalis-modern",
  "adat-anggun",
  "sinema-hangat",
] as const;

export type TemplateKey = (typeof TEMPLATE_KEYS)[number];

/**
 * Template premium butuh entitlement `invitation.premium_templates`. Daftar ini harus
 * sama dengan trigger `invitations_premium_guard` di database (dijaga tes paritas).
 */
export const PREMIUM_TEMPLATE_KEYS = [
  "daun-botani",
  "senja-terakota",
  "adat-anggun",
  "sinema-hangat",
] as const satisfies readonly TemplateKey[];

export function isPremiumTemplate(key: string): boolean {
  return (PREMIUM_TEMPLATE_KEYS as readonly string[]).includes(key);
}

export type InvitationTemplate = {
  key: TemplateKey;
  name: string;
  description: string;
  pageBg: string;
  cardBg: string;
  textPrimary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  border: string;
  fontClass: string;
  ornament: "botanical" | "arch" | "diamond" | "line" | "batik";
};

/**
 * Lima template undangan orisinal Mireva (tanpa aset eksternal berat,
 * mendukung Lighthouse mobile >= 85).
 */
export const INVITATION_TEMPLATES: Record<TemplateKey, InvitationTemplate> = {
  "kertas-klasik": {
    key: "kertas-klasik",
    name: "Kertas Klasik",
    description: "Nuansa kertas hangat gading dengan aksen hijau daun editorial.",
    pageBg: "#FAF7F2",
    cardBg: "#FFFFFF",
    textPrimary: "#232924",
    textMuted: "#5B645C",
    accent: "#2E5A44",
    accentSoft: "#E7F0EB",
    border: "#E5DDD0",
    fontClass: "font-heading",
    ornament: "botanical",
  },
  "daun-botani": {
    key: "daun-botani",
    name: "Daun Botani",
    description: "Palet sage lembut dan bingkai lengkung alami yang segar.",
    pageBg: "#F3F6F2",
    cardBg: "#FCFDFB",
    textPrimary: "#1E2B22",
    textMuted: "#4E6354",
    accent: "#3F6F52",
    accentSoft: "#DFECE3",
    border: "#D2E0D6",
    fontClass: "font-heading",
    ornament: "arch",
  },
  "senja-terakota": {
    key: "senja-terakota",
    name: "Senja Terakota",
    description: "Warna pasir hangat dan terakota yang intim untuk acara sore.",
    pageBg: "#FBF5F0",
    cardBg: "#FFFDFB",
    textPrimary: "#2D1E19",
    textMuted: "#6F5349",
    accent: "#A44E36",
    accentSoft: "#F5E2DB",
    border: "#EAD6CB",
    fontClass: "font-heading",
    ornament: "diamond",
  },
  "minimalis-modern": {
    key: "minimalis-modern",
    name: "Minimalis Modern",
    description: "Tipografi bersih dengan ruang lega dan kontras monokrom rapi.",
    pageBg: "#F7F7F5",
    cardBg: "#FFFFFF",
    textPrimary: "#171717",
    textMuted: "#595959",
    accent: "#262626",
    accentSoft: "#EBEBE8",
    border: "#E0E0DC",
    fontClass: "font-sans",
    ornament: "line",
  },
  "adat-anggun": {
    key: "adat-anggun",
    name: "Adat Anggun",
    description: "Perpaduan marun dalam dan aksen emas lembut bernuansa sakral.",
    pageBg: "#FAF4EE",
    cardBg: "#FFFDF9",
    textPrimary: "#2A1818",
    textMuted: "#694D4A",
    accent: "#7A2832",
    accentSoft: "#F3E4E5",
    border: "#E3CFBF",
    fontClass: "font-heading",
    ornament: "batik",
  },
  "sinema-hangat": {
    key: "sinema-hangat",
    name: "Sinema Hangat",
    description: "Nuansa malam intim dengan foto layar penuh, tab sesi, dan tiket QR.",
    pageBg: "#15110F",
    cardBg: "#211B18",
    textPrimary: "#F7F1E7",
    textMuted: "#C7B9A8",
    accent: "#E2BE8D",
    accentSoft: "#2B231F",
    border: "#3D322B",
    fontClass: "font-heading",
    ornament: "line",
  },
};

export const INVITATION_TEMPLATE_LIST = TEMPLATE_KEYS.map((key) => INVITATION_TEMPLATES[key]);

export function getInvitationTemplate(key: string): InvitationTemplate {
  if (Object.hasOwn(INVITATION_TEMPLATES, key)) {
    return INVITATION_TEMPLATES[key as TemplateKey];
  }
  return INVITATION_TEMPLATES["kertas-klasik"];
}
