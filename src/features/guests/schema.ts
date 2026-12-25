import { z } from "zod";
import { normalizeGuestName, normalizeGuestPhone, type GuestSide } from "@/lib/guests/normalize";

export const GUEST_CATEGORIES = ["vip", "family", "regular"] as const;
export type GuestCategory = (typeof GUEST_CATEGORIES)[number];

export const GUEST_SIDES = ["groom", "bride", "both"] as const satisfies readonly GuestSide[];

export const EVENT_SESSION_KINDS = ["akad", "pemberkatan", "resepsi", "adat", "lainnya"] as const;
export type EventSessionKind = (typeof EVENT_SESSION_KINDS)[number];

const idSchema = z.uuid();

const optionalPhoneSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((value) => {
    const trimmed = (value ?? "").trim();
    return trimmed === "" ? null : trimmed;
  })
  .refine((value) => value === null || value.length <= 40, {
    message: "phone_too_long",
  });

const optionalUuidSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((value) => {
    const trimmed = (value ?? "").trim();
    return trimmed === "" ? null : trimmed;
  })
  .refine((value) => value === null || idSchema.safeParse(value).success, {
    message: "invalid_uuid",
  });

const paxQuotaSchema = z
  .union([z.string(), z.number()])
  .transform((value) => {
    if (typeof value === "number") return Number.isInteger(value) ? value : Number.NaN;
    const trimmed = value.trim();
    if (trimmed === "") return 1;
    const parsed = Number(trimmed);
    return Number.isInteger(parsed) ? parsed : Number.NaN;
  })
  .refine((value) => Number.isInteger(value) && value >= 1 && value <= 50, {
    message: "invalid_pax_quota",
  });

export const guestSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: optionalPhoneSchema,
  groupId: optionalUuidSchema,
  category: z.enum(GUEST_CATEGORIES).default("regular"),
  side: z.enum(GUEST_SIDES).default("both"),
  paxQuota: paxQuotaSchema,
  notes: z.string().trim().max(500).default(""),
  sessionIds: z.array(idSchema).default([]),
});

export type GuestInput = z.infer<typeof guestSchema>;

export const guestGroupSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

export type GuestGroupInput = z.infer<typeof guestGroupSchema>;

const optionalMapsUrlSchema = z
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
  }, "invalid_maps_url");

const optionalLocalDateTimeSchema = z
  .string()
  .trim()
  .refine((value) => value === "" || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value), {
    message: "invalid_datetime",
  });

export const eventSessionSchema = z
  .object({
    kind: z.enum(EVENT_SESSION_KINDS),
    name: z.string().trim().min(1).max(120),
    startsAt: optionalLocalDateTimeSchema.default(""),
    endsAt: optionalLocalDateTimeSchema.default(""),
    venueName: z.string().trim().max(160).default(""),
    venueAddress: z.string().trim().max(400).default(""),
    mapsUrl: optionalMapsUrlSchema.default(""),
  })
  .refine((data) => !data.startsAt || !data.endsAt || data.endsAt >= data.startsAt, {
    message: "ends_before_starts",
    path: ["endsAt"],
  });

export type EventSessionInput = z.infer<typeof eventSessionSchema>;

export const importGuestRowSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: optionalPhoneSchema,
  groupName: z.string().trim().max(80).default(""),
  category: z.enum(GUEST_CATEGORIES).default("regular"),
  side: z.enum(GUEST_SIDES).default("both"),
  paxQuota: paxQuotaSchema,
  notes: z.string().trim().max(500).default(""),
});

export type ImportGuestRow = z.infer<typeof importGuestRowSchema>;

export const importGuestsBatchSchema = z.object({
  rows: z.array(importGuestRowSchema).min(1).max(2000),
  sessionIds: z.array(idSchema).default([]),
});

export type ImportGuestsBatch = z.infer<typeof importGuestsBatchSchema>;

export type DuplicateFlag = "in_db" | "in_file" | null;

function dedupeKey(nameNormalized: string, phoneNormalized: string | null): string {
  return `${nameNormalized}|${phoneNormalized ?? ""}`;
}

/**
 * Menandai baris impor yang berpotensi duplikat terhadap daftar tamu di DB
 * maupun baris sebelumnya di dalam file yang sama.
 */
export function detectImportDuplicates(
  rows: readonly { name: string; phone?: string | null }[],
  existing: readonly { nameNormalized: string; phoneNormalized: string | null }[],
): DuplicateFlag[] {
  const dbExact = new Set<string>();
  const dbPhones = new Set<string>();
  for (const item of existing) {
    dbExact.add(dedupeKey(item.nameNormalized, item.phoneNormalized));
    if (item.phoneNormalized) dbPhones.add(item.phoneNormalized);
  }

  const seenInFileExact = new Set<string>();
  const seenInFilePhones = new Set<string>();

  return rows.map((row) => {
    const nameNorm = normalizeGuestName(row.name);
    const phoneNorm = normalizeGuestPhone(row.phone);
    const key = dedupeKey(nameNorm, phoneNorm);

    let flag: DuplicateFlag = null;
    if (dbExact.has(key) || (phoneNorm !== null && dbPhones.has(phoneNorm))) {
      flag = "in_db";
    } else if (
      seenInFileExact.has(key) ||
      (phoneNorm !== null && seenInFilePhones.has(phoneNorm))
    ) {
      flag = "in_file";
    }

    seenInFileExact.add(key);
    if (phoneNorm !== null) seenInFilePhones.add(phoneNorm);
    return flag;
  });
}

export const bulkSessionsSchema = z.object({
  guestIds: z.array(z.uuid()).min(1).max(2000),
  sessionIds: z.array(z.uuid()).min(1).max(50),
});
