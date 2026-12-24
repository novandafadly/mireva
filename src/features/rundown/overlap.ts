import { formatClock, type WeddingTimezone } from "@/lib/dates";

/** Menghitung string jam selesai dari `startsAt` dan `durationMin` di zona wedding. */
export function computeEndClock(
  startsAt: string | null,
  durationMin: number | null,
  timezone: WeddingTimezone,
): string | null {
  if (!startsAt || !durationMin || durationMin <= 0) return null;
  const startMs = new Date(startsAt).getTime();
  if (Number.isNaN(startMs)) return null;
  return formatClock(new Date(startMs + durationMin * 60_000).toISOString(), timezone);
}

/** Mendeteksi item rundown yang waktunya saling bertabrakan dalam satu sesi. */
export function detectRundownConflicts(
  items: readonly { id: string; startsAt: string | null; durationMin: number | null }[],
): Set<string> {
  const ranges = items
    .flatMap((item) => {
      if (!item.startsAt || !item.durationMin || item.durationMin <= 0) return [];
      const start = new Date(item.startsAt).getTime();
      if (Number.isNaN(start)) return [];
      return [{ id: item.id, start, end: start + item.durationMin * 60_000 }];
    })
    .sort((a, b) => a.start - b.start);

  const conflicts = new Set<string>();
  for (let i = 0; i < ranges.length; i += 1) {
    const curr = ranges[i]!;
    for (let j = i + 1; j < ranges.length; j += 1) {
      const next = ranges[j]!;
      if (next.start < curr.end) {
        conflicts.add(curr.id);
        conflicts.add(next.id);
      } else {
        break;
      }
    }
  }
  return conflicts;
}
