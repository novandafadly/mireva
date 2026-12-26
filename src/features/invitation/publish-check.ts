import { dateInZone, startOfDayInZone, type WeddingTimezone } from "@/lib/dates";
import { sessionTemplates } from "@/templates/general";

export type PublishWarning = "noDate" | "noSessions" | "noVenue" | "defaultTime";

export type PublishCheckSession = {
  startsAt: string | null;
  venueName: string;
  venueAddress: string;
};

/** Jam mulai bawaan dari template sesi (menit sejak tengah malam), untuk mengenali jam yang belum diubah. */
const DEFAULT_START_MINUTES: ReadonlySet<number> = new Set(
  [...sessionTemplates("akad"), ...sessionTemplates("pemberkatan"), ...sessionTemplates(null)].map(
    (template) => template.startMinute,
  ),
);

function minuteOfDay(instant: string, timezone: WeddingTimezone): number {
  const dayStart = startOfDayInZone(dateInZone(new Date(instant), timezone), timezone).getTime();
  return Math.round((new Date(instant).getTime() - dayStart) / 60_000);
}

/**
 * Hal yang sebaiknya dilengkapi sebelum undangan terbit: tanggal belum ada, tidak ada sesi,
 * tempat kosong, atau jam sesi masih jam bawaan. Ini peringatan, bukan penghalang.
 */
export function publishWarnings(input: {
  dateStart: string | null;
  timezone: WeddingTimezone;
  sessions: readonly PublishCheckSession[];
}): PublishWarning[] {
  const warnings: PublishWarning[] = [];
  if (!input.dateStart) warnings.push("noDate");
  if (input.sessions.length === 0) {
    warnings.push("noSessions");
    return warnings;
  }
  if (input.sessions.some((s) => !s.venueName.trim() && !s.venueAddress.trim())) {
    warnings.push("noVenue");
  }
  if (
    input.sessions.some(
      (s) => s.startsAt && DEFAULT_START_MINUTES.has(minuteOfDay(s.startsAt, input.timezone)),
    )
  ) {
    warnings.push("defaultTime");
  }
  return warnings;
}
