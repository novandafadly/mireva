export type StageKey = "flexible" | "longTerm" | "sixMonths" | "threeMonths" | "finalMonth";

export type DatePlan = {
  kind: "unknown" | "past" | "today" | "upcoming";
  daysLeft: number | null;
  stageKey: StageKey;
};

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

function parseUtcDay(iso: string): number | null {
  const match = ISO_DATE.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = Date.UTC(year, month - 1, day);
  const check = new Date(utc);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return utc;
}

/**
 * Menghitung hitung mundur dan tahap prioritas persiapan dari tanggal acara YYYY-MM-DD.
 * Perhitungan dilakukan di UTC tengah malam agar bebas selisih jam lokal.
 */
export function computeDatePlan(dateStr: string, todayIso: string): DatePlan {
  if (!dateStr || dateStr === "unknown") {
    return { kind: "unknown", daysLeft: null, stageKey: "flexible" };
  }
  const target = parseUtcDay(dateStr);
  const today = parseUtcDay(todayIso);
  if (target === null || today === null) {
    return { kind: "unknown", daysLeft: null, stageKey: "flexible" };
  }

  const diffDays = Math.round((target - today) / MS_PER_DAY);
  if (diffDays < 0) {
    return { kind: "past", daysLeft: 0, stageKey: "finalMonth" };
  }
  if (diffDays === 0) {
    return { kind: "today", daysLeft: 0, stageKey: "finalMonth" };
  }
  if (diffDays <= 30) {
    return { kind: "upcoming", daysLeft: diffDays, stageKey: "finalMonth" };
  }
  if (diffDays <= 90) {
    return { kind: "upcoming", daysLeft: diffDays, stageKey: "threeMonths" };
  }
  if (diffDays <= 180) {
    return { kind: "upcoming", daysLeft: diffDays, stageKey: "sixMonths" };
  }
  return { kind: "upcoming", daysLeft: diffDays, stageKey: "longTerm" };
}
