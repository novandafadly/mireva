/** Tahap garis waktu hitung mundur: 12, 9, 6, 3 bulan sebelum hari H, lalu hari H. */
export const STAGE_MONTHS = [12, 9, 6, 3, 0] as const;

const MS_PER_DAY = 86_400_000;

function utcMs(date: string): number {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d);
}

/** Tanggal kalender `months` bulan sebelum `date`; hari dijepit ke akhir bulan. */
function monthsBefore(date: string, months: number): number {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const lastDay = new Date(Date.UTC(y, m - 1 - months + 1, 0)).getUTCDate();
  return Date.UTC(y, m - 1 - months, Math.min(d, lastDay));
}

export type Timeline = {
  /** Posisi tiap tahap (persen, 0 sampai 100), searah STAGE_MONTHS. */
  stages: number[];
  /** Posisi hari ini (persen), dijepit ke 0..100. */
  today: number;
};

export function countdownTimeline(weddingDate: string, today: string): Timeline {
  const start = monthsBefore(weddingDate, 12);
  const span = (utcMs(weddingDate) - start) / MS_PER_DAY;
  const at = (ms: number) => Math.min(100, Math.max(0, ((ms - start) / MS_PER_DAY / span) * 100));
  return {
    stages: STAGE_MONTHS.map((months) => at(monthsBefore(weddingDate, months))),
    today: at(utcMs(today)),
  };
}
