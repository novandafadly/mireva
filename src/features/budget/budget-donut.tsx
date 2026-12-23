import { categoryColor, compactRupiah } from "./category-colors";

export type DonutSegment = {
  id: string;
  name: string;
  amount: number;
};

/**
 * Grafik donat alokasi anggaran murni SVG memakai token --cat-1..--cat-6 (D-042).
 */
export function BudgetDonut({
  segments,
  total,
  centerLabel,
}: {
  segments: DonutSegment[];
  total: number;
  centerLabel: string;
}) {
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const positive = segments.filter((s) => s.amount > 0);
  const sum = positive.reduce((acc, s) => acc + s.amount, 0);

  let cumulative = 0;

  return (
    <div className="flex flex-col gap-5">
      <div className="relative mx-auto flex size-48 items-center justify-center">
        <svg viewBox="0 0 160 160" className="size-48 -rotate-90" aria-hidden="true">
          <circle cx="80" cy="80" r={radius} fill="none" stroke="var(--track)" strokeWidth="26" />
          {sum > 0
            ? positive.map((seg, index) => {
                const ratio = seg.amount / sum;
                const length = ratio * circumference;
                const offset = -cumulative * circumference;
                cumulative += ratio;
                return (
                  <circle
                    key={seg.id}
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    stroke={`var(--cat-${(index % 6) + 1})`}
                    strokeWidth="26"
                    strokeDasharray={`${length} ${circumference}`}
                    strokeDashoffset={offset}
                  />
                );
              })
            : null}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xs text-muted-foreground">{centerLabel}</span>
          <span className="mt-0.5 text-xl font-bold tracking-[-0.02em] tabular-nums">
            {total >= 1_000_000
              ? `Rp${compactRupiah(total)}`
              : total === 0
                ? "Rp0"
                : `${Math.round(total / 1000)} rb`}
          </span>
        </div>
      </div>

      {positive.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border/80">
          {positive.map((seg, index) => (
            <li key={seg.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="flex min-w-0 items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className={`size-3 shrink-0 rounded-full ${categoryColor(index).bg}`}
                />
                <span className="truncate font-medium text-foreground">{seg.name}</span>
              </span>
              <span className="shrink-0 font-medium text-foreground tabular-nums">
                {seg.amount >= 1_000_000
                  ? `Rp${compactRupiah(seg.amount)}`
                  : `Rp${seg.amount.toLocaleString("id-ID")}`}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
