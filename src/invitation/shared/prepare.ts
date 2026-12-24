import type { InvitationSection, MusicTrackKey } from "@/features/invitation/schema";
import { visibleSections } from "@/features/invitation/schema";

/** `date_start` datang sebagai tanggal ISO (YYYY-MM-DD); tamu membacanya sebagai "12 Juni 2027". */
export function formatLongDate(value: string | null, timezone: string): string | null {
  if (!value) return null;
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: timezone,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

/** Bagian tanggal sesi acara dalam zona waktu pernikahan. */
export function dateParts(iso: string, timezone: string) {
  const date = new Date(iso);
  const pick = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("id-ID", { timeZone: timezone, ...options }).format(date);
  return {
    day: pick({ day: "numeric" }),
    month: pick({ month: "long" }),
    year: pick({ year: "numeric" }),
    weekday: pick({ weekday: "long" }),
  };
}

export function initialOf(name: string): string {
  return Array.from(name.trim())[0]?.toUpperCase() ?? "";
}

export function firstSessionStart(sessions: { startsAt: string | null }[]): string | null {
  let earliest: string | null = null;
  for (const session of sessions) {
    if (!session.startsAt) continue;
    if (earliest === null || Date.parse(session.startsAt) < Date.parse(earliest)) {
      earliest = session.startsAt;
    }
  }
  return earliest;
}

/** Musik hanya berlaku bila blok musik terlihat; selalu opt-in di sisi tamu (D-014). */
export function musicTrackOf(sections: InvitationSection[]): MusicTrackKey {
  const music = sections.find((section) => section.type === "music" && section.visible);
  if (!music || music.type !== "music") return "none";
  if (music.data.trackKey === "custom" && !music.data.customAudioUrl) return "none";
  return music.data.trackKey;
}

export function musicAudioUrlOf(sections: InvitationSection[]): string | undefined {
  const music = sections.find((section) => section.type === "music" && section.visible);
  if (!music || music.type !== "music") return undefined;
  if (music.data.trackKey !== "custom" || !music.data.customAudioUrl) return undefined;
  return music.data.customAudioUrl;
}

/** Blok yang dirender sebagai bagian undangan, dalam urutan editor (tanpa blok musik). */
export function orderedSections(sections: InvitationSection[]): InvitationSection[] {
  return visibleSections(sections).filter((section) => section.type !== "music");
}

export type GalleryShape = "tall" | "square" | "portrait";
const SHAPES: GalleryShape[] = ["tall", "square", "portrait"];

/** Membagi foto ke kolom bergantian; `n` adalah nomor urut asli (mulai 1). */
export function galleryColumns(
  urls: string[],
  columns = 2,
): { url: string; shape: GalleryShape; n: number }[][] {
  const result: { url: string; shape: GalleryShape; n: number }[][] = Array.from(
    { length: columns },
    () => [],
  );
  urls.forEach((url, i) => {
    result[i % columns]!.push({
      url,
      shape: SHAPES[(i + Math.floor(i / columns)) % SHAPES.length]!,
      n: i + 1,
    });
  });
  return result;
}

const normalizeTitle = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/^pernikahan\s+/, "");

/** Mengembalikan headline hanya jika berbeda dari nama pasangan / judul bawaan undangan. */
export function customHeroHeadline(
  headline: string,
  displayName: string,
  partnerAName: string,
  partnerBName: string,
): string | null {
  const trimmed = headline.trim();
  if (!trimmed) return null;
  const candidate = normalizeTitle(trimmed);
  const defaults = new Set([
    normalizeTitle(displayName),
    normalizeTitle(`${partnerAName} & ${partnerBName}`),
    normalizeTitle(`${partnerBName} & ${partnerAName}`),
  ]);
  return defaults.has(candidate) ? null : trimmed;
}
