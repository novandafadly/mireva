import { z } from "zod";
import { TEMPLATE_KEYS } from "@/invitation/templates";

/** Daftar slug terlarang (sejajar dengan constraint SQL di migrasi M-11, DG-09). */
export const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "app",
  "auth",
  "crew",
  "daftar",
  "demo",
  "gabung",
  "harga",
  "health",
  "help",
  "layar",
  "login",
  "lupa-sandi",
  "masuk",
  "pengaturan",
  "privasi",
  "privacy",
  "public",
  "rsvp",
  "signup",
  "status",
  "support",
  "syarat",
  "terms",
  "u",
  "undangan",
  "www",
]);

export const invitationSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]([a-z0-9-]{1,38}[a-z0-9])$/, "invalid_slug_format")
  .refine((slug) => !RESERVED_SLUGS.has(slug), "reserved_slug");

export const MUSIC_TRACK_KEYS = [
  "none",
  "canon-piano",
  "clair-de-lune",
  "akustik-hangat",
  "melodi-senja",
  "harmoni-pagi",
  "gamelan-lembut",
  "custom",
] as const;
export type MusicTrackKey = (typeof MUSIC_TRACK_KEYS)[number];

const optionalHttpUrl = z
  .string()
  .trim()
  .max(500)
  .refine((value) => {
    if (value === "") return true;
    try {
      const parsed = new URL(value);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  }, "invalid_url");

export const heroDataSchema = z.object({
  headline: z.string().trim().max(120).default(""),
  subheadline: z.string().trim().max(240).default(""),
  coverImageUrl: optionalHttpUrl.default(""),
});

export const coupleDataSchema = z.object({
  partnerAFullName: z.string().trim().max(120).default(""),
  partnerAParents: z.string().trim().max(200).default(""),
  partnerBFullName: z.string().trim().max(120).default(""),
  partnerBParents: z.string().trim().max(200).default(""),
  partnerAPhotoUrl: optionalHttpUrl.default(""),
  partnerBPhotoUrl: optionalHttpUrl.default(""),
  quote: z.string().trim().max(500).default(""),
});

export const storyDataSchema = z.object({
  title: z.string().trim().max(120).default("Kisah Kami"),
  body: z.string().trim().max(3000).default(""),
});

export const scheduleDataSchema = z.object({
  title: z.string().trim().max(120).default("Rangkaian Acara"),
  intro: z.string().trim().max(400).default(""),
});

export const galleryDataSchema = z.object({
  title: z.string().trim().max(120).default("Galeri"),
  imageUrls: z
    .array(optionalHttpUrl.refine((v) => v !== "", "empty_url"))
    .max(12)
    .default([]),
});

export const bankAccountSchema = z.object({
  bankName: z.string().trim().min(1).max(60),
  accountNumber: z.string().trim().min(1).max(40),
  accountHolder: z.string().trim().min(1).max(120),
});

/** Amplop digital bersifat tampilan informasi rekening/QRIS saja (D-022). */
export const envelopeDataSchema = z.object({
  title: z.string().trim().max(120).default("Tanda Kasih"),
  note: z.string().trim().max(400).default(""),
  bankAccounts: z.array(bankAccountSchema).max(5).default([]),
  qrisImageUrl: optionalHttpUrl.default(""),
});

/** Musik latar bawaan bebas royalti atau unggahan MP3 milik pasangan, selalu opt-in tanpa autoplay (D-014, DG-10). */
export const musicDataSchema = z.object({
  trackKey: z.enum(MUSIC_TRACK_KEYS).default("none"),
  customAudioUrl: optionalHttpUrl.default(""),
  customAudioTitle: z.string().trim().max(80).default(""),
  audioRightsConfirmed: z.boolean().default(false),
});

export const messagesDataSchema = z.object({
  title: z.string().trim().max(120).default("Ucapan & Doa"),
});

export const invitationSectionSchema = z.discriminatedUnion("type", [
  z.object({
    id: z.string().min(1),
    type: z.literal("hero"),
    visible: z.boolean(),
    data: heroDataSchema,
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("couple"),
    visible: z.boolean(),
    data: coupleDataSchema,
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("story"),
    visible: z.boolean(),
    data: storyDataSchema,
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("schedule"),
    visible: z.boolean(),
    data: scheduleDataSchema,
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("gallery"),
    visible: z.boolean(),
    data: galleryDataSchema,
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("envelope"),
    visible: z.boolean(),
    data: envelopeDataSchema,
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("music"),
    visible: z.boolean(),
    data: musicDataSchema,
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal("messages"),
    visible: z.boolean(),
    data: messagesDataSchema,
  }),
]);

export type InvitationSection = z.infer<typeof invitationSectionSchema>;

export const SECTION_TYPES = [
  "hero",
  "couple",
  "story",
  "schedule",
  "gallery",
  "envelope",
  "music",
  "messages",
] as const satisfies readonly InvitationSection["type"][];

/** Blok yang boleh tampil ke tamu: tersembunyi tidak pernah sampai ke publik. */
export function visibleSections(sections: InvitationSection[]): InvitationSection[] {
  return sections.filter((section) => section.visible);
}

/** Memindahkan blok satu posisi (untuk kontrol keyboard); di luar batas tidak mengubah apa pun. */
export function moveSection(
  sections: InvitationSection[],
  id: string,
  direction: -1 | 1,
): InvitationSection[] {
  const from = sections.findIndex((section) => section.id === id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= sections.length) return sections;
  const next = [...sections];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}

export const invitationConfigSchema = z.object({
  slug: invitationSlugSchema,
  templateKey: z.enum(TEMPLATE_KEYS),
  status: z.enum(["draft", "published"]),
  rsvpDeadline: z
    .string()
    .trim()
    .refine((value) => value === "" || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value), {
      message: "invalid_deadline",
    })
    .default(""),
  waMessageTemplate: z.string().trim().max(1000).default(""),
  sections: z
    .array(invitationSectionSchema)
    .max(16)
    .superRefine((sections, ctx) => {
      const ids = new Set(sections.map((section) => section.id));
      const types = new Set(sections.map((section) => section.type));
      if (ids.size !== sections.length) {
        ctx.addIssue({ code: "custom", message: "duplicate_section_id" });
      }
      // Editor dan renderer mengandalkan tepat satu blok per tipe; urutannya bebas.
      if (types.size !== sections.length || types.size !== SECTION_TYPES.length) {
        ctx.addIssue({ code: "custom", message: "sections_must_have_each_type_once" });
      }
    }),
});

export type InvitationConfigInput = z.infer<typeof invitationConfigSchema>;

export const publicRsvpPayloadSchema = z.object({
  token: z.string().trim().min(22).max(64),
  responses: z
    .array(
      z.object({
        eventSessionId: z.uuid(),
        status: z.enum(["attending", "declined"]),
        paxCount: z.number().int().min(0).max(50),
      }),
    )
    .min(1)
    .max(20),
  displayName: z.string().trim().max(120).optional(),
  message: z.string().trim().max(500).optional(),
});

export const publicOpenedPayloadSchema = z.object({
  token: z.string().trim().min(22).max(64),
});

export function defaultInvitationSections(
  partnerAName: string,
  partnerBName: string,
): InvitationSection[] {
  return [
    {
      id: "hero",
      type: "hero",
      visible: true,
      data: {
        headline: `${partnerAName} & ${partnerBName}`,
        subheadline:
          "Dengan memohon rahmat dan ridho Tuhan, kami mengundang Anda hadir di hari bahagia kami.",
        coverImageUrl: "",
      },
    },
    {
      id: "couple",
      type: "couple",
      visible: true,
      data: {
        partnerAFullName: partnerAName,
        partnerAParents: "",
        partnerBFullName: partnerBName,
        partnerBParents: "",
        partnerAPhotoUrl: "",
        partnerBPhotoUrl: "",
        quote: "",
      },
    },
    {
      id: "story",
      type: "story",
      visible: false,
      data: { title: "Kisah Kami", body: "" },
    },
    {
      id: "schedule",
      type: "schedule",
      visible: true,
      data: { title: "Rangkaian Acara", intro: "" },
    },
    {
      id: "gallery",
      type: "gallery",
      visible: false,
      data: { title: "Galeri", imageUrls: [] },
    },
    {
      id: "envelope",
      type: "envelope",
      visible: false,
      data: { title: "Tanda Kasih", note: "", bankAccounts: [], qrisImageUrl: "" },
    },
    {
      id: "music",
      type: "music",
      visible: false,
      data: {
        trackKey: "none",
        customAudioUrl: "",
        customAudioTitle: "",
        audioRightsConfirmed: false,
      },
    },
    {
      id: "messages",
      type: "messages",
      visible: true,
      data: { title: "Ucapan & Doa" },
    },
  ];
}

/**
 * Teks bawaan memakai bagian opsional `[[ ... ]]`: bagian itu dibuang utuh bila salah satu
 * variabel di dalamnya kosong, sehingga pesan tidak berisi kata pengisi seperti "lokasi di undangan".
 */
export const DEFAULT_WA_TEMPLATE =
  "Halo {sapaan}, dengan penuh kebahagiaan kami mengundang Bapak/Ibu/Saudara/i ke pernikahan[[ {mempelai}]][[ pada {tanggal}]][[ di {lokasi}]]. Informasi lengkap & konfirmasi kehadiran dapat dibuka di: {link}";

export const DEFAULT_WA_FOLLOWUP_TEMPLATE =
  "Halo {sapaan}, sekadar mengingatkan konfirmasi kehadiran (RSVP) untuk pernikahan[[ {mempelai}]][[ ({sesi})]][[ pada {tanggal}]][[ di {lokasi}]].[[ Undangan berlaku untuk {kuota}.]] Mohon konfirmasi melalui tautan: {link}";

export type WaTemplateVars = {
  sesi?: string;
  tanggal?: string;
  lokasi?: string;
  kuota?: string;
  mempelai?: string;
};

const HONORIFIC =
  /^(bapak|bpk|pak|ibu|bu|keluarga|saudara|saudari|sdr|sdri|kakak|kak|mas|mbak|abang|bang|dr|drs|dra|prof|ir|h|hj|haji|hajjah|om|tante|tan|eyang|opa|oma)\b\.?/i;

/** Nama yang sudah diawali sebutan hormat tidak perlu disapa "Bapak/Ibu/Saudara/i" lagi. */
export function hasHonorific(name: string): boolean {
  return HONORIFIC.test(name.trim());
}

export function greetingFor(name: string): string {
  const clean = name.trim();
  return hasHonorific(clean) ? clean : `Bapak/Ibu/Saudara/i ${clean}`;
}

const LEGACY_GREETING = /Bapak\/Ibu\/Saudara\/i \{nama\}/g;
const PLACEHOLDER = /\{(nama|sapaan|link|sesi|tanggal|lokasi|kuota|mempelai)\}/g;
const OPTIONAL = /\[\[([\s\S]*?)\]\]/g;

export function formatWaMessage(
  template: string,
  guestName: string,
  inviteUrl: string,
  vars?: WaTemplateVars,
): string {
  const values: Record<string, string> = {
    nama: guestName,
    sapaan: greetingFor(guestName),
    link: inviteUrl,
    sesi: vars?.sesi?.trim() ?? "",
    tanggal: vars?.tanggal?.trim() ?? "",
    lokasi: vars?.lokasi?.trim() ?? "",
    kuota: vars?.kuota?.trim() ?? "",
    mempelai: vars?.mempelai?.trim() ?? "",
  };
  // Pengganti untuk teks lama yang tersimpan: kata pengisi hanya berlaku di luar bagian opsional.
  const legacyFiller: Record<string, string> = {
    sesi: "acara kami",
    tanggal: "jadwal di undangan",
    lokasi: "lokasi di undangan",
    kuota: "sesuai undangan",
  };

  let source = template.trim() || DEFAULT_WA_TEMPLATE;
  // Teks lama "Bapak/Ibu/Saudara/i {nama}" tidak boleh menjadi "Bapak/Ibu/Saudara/i Bapak Budi".
  if (hasHonorific(guestName)) source = source.replace(LEGACY_GREETING, "{nama}");

  const kept = source.replace(OPTIONAL, (_match, inner: string) => {
    const names = [...inner.matchAll(PLACEHOLDER)].map((m) => m[1] as string);
    return names.some((name) => (values[name] ?? "") === "") ? "" : inner;
  });
  // Satu putaran agar nilai yang berisi "{link}" atau "[[" tidak diproses lagi.
  return kept.replace(PLACEHOLDER, (_match, name: string) => {
    const value = values[name] ?? "";
    return value || legacyFiller[name] || "";
  });
}

/** Membentuk URL `https://wa.me/...` untuk kirim personal ke tamu. */
export function buildWaShareUrl(
  phoneNormalized: string | null,
  template: string,
  guestName: string,
  inviteUrl: string,
  vars?: WaTemplateVars,
): string {
  const text = encodeURIComponent(formatWaMessage(template, guestName, inviteUrl, vars));
  const digits = phoneNormalized ? phoneNormalized.replace(/[^0-9]/g, "") : "";
  return digits ? `https://wa.me/${digits}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function slugifyWeddingName(displayName: string): string {
  const base = displayName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  if (base.length < 3 || RESERVED_SLUGS.has(base)) {
    return `acara-${base || "kami"}`.slice(0, 40);
  }
  return base;
}

export function parseSections(
  raw: unknown,
  partnerA: string,
  partnerB: string,
): InvitationSection[] {
  const parsed = z.array(invitationSectionSchema).safeParse(raw);
  if (parsed.success && parsed.data.length > 0) return parsed.data;
  return defaultInvitationSections(partnerA, partnerB);
}
