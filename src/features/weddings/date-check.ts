import { dateInZone, type WeddingTimezone } from "@/lib/dates";

export type WeddingDates = { dateStart: string | null; dateEnd: string | null };

/** True bila tanggal pernikahan berubah. */
export function weddingDatesChanged(before: WeddingDates, after: WeddingDates): boolean {
  return before.dateStart !== after.dateStart || before.dateEnd !== after.dateEnd;
}

/**
 * Nama sesi yang tanggalnya (di zona wedding) jatuh di luar rentang tanggal pernikahan.
 * Tanpa tanggal pernikahan tidak ada yang bisa dibandingkan, sesi tanpa jam diabaikan.
 */
export function sessionsOutsideWeddingDates(
  sessions: readonly { name: string; startsAt: string | null }[],
  dates: WeddingDates,
  timezone: WeddingTimezone,
): string[] {
  if (!dates.dateStart) return [];
  const first = dates.dateStart;
  const last = dates.dateEnd ?? dates.dateStart;
  return sessions
    .filter((session) => {
      if (!session.startsAt) return false;
      const day = dateInZone(new Date(session.startsAt), timezone);
      return day < first || day > last;
    })
    .map((session) => session.name);
}
