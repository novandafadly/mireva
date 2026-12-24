import { addDays, dateInZone, daysBetween, formatClock, type WeddingTimezone } from "@/lib/dates";

export type NotificationKind = "payment_due" | "checklist_due" | "assignment_digest" | "system";

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agt",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

/** Tujuan halaman ruang kerja untuk setiap jenis notifikasi in-app. */
export function notificationHref(weddingId: string, kind: NotificationKind): string {
  const base = `/app/w/${weddingId}`;
  switch (kind) {
    case "payment_due":
      return `${base}/anggaran/pembayaran`;
    case "checklist_due":
    case "assignment_digest":
      return `${base}/checklist`;
    case "system":
      return `${base}/dasbor`;
  }
}

/** Batas tanggal tenggat H+N sesuai zona waktu wedding (YYYY-MM-DD). */
export function computeReminderHorizon(
  now: Date,
  timezone: WeddingTimezone,
  daysAhead = 3,
): string {
  return addDays(dateInZone(now, timezone), daysAhead);
}

/** Benar bila `dueDate` (YYYY-MM-DD) jatuh tempo <= H+N di zona waktu wedding. */
export function isWithinReminderHorizon(
  dueDate: string,
  now: Date,
  timezone: WeddingTimezone,
  daysAhead = 3,
): boolean {
  return dueDate <= computeReminderHorizon(now, timezone, daysAhead);
}

/** Daftar penerima pengingat checklist: semua co-owner + assignee (tanpa duplikasi). */
export function resolveChecklistRecipients(
  ownerIds: readonly string[],
  assigneeUserId: string | null | undefined,
): string[] {
  const unique = new Set<string>(ownerIds);
  if (assigneeUserId) unique.add(assigneeUserId);
  return [...unique];
}

/** Format waktu notifikasi dalam zona waktu wedding (Hari ini / Kemarin / tanggal singkat). */
export function formatNotificationTimestamp(
  iso: string,
  timezone: WeddingTimezone,
  now: Date = new Date(),
): string {
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime())) return "";
  const notifDate = dateInZone(instant, timezone);
  const today = dateInZone(now, timezone);
  const diff = daysBetween(notifDate, today);
  const clock = formatClock(iso, timezone);
  if (diff === 0) return `Hari ini · ${clock}`;
  if (diff === 1) return `Kemarin · ${clock}`;
  const [year, month, day] = notifDate.split("-");
  const monthLabel = MONTHS_SHORT[Number(month) - 1] ?? month;
  return `${Number(day)} ${monthLabel} ${year} · ${clock}`;
}
