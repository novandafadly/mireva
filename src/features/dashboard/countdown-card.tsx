import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { STAGE_MONTHS, type Timeline } from "./timeline";

const STAGE_CLASS =
  "absolute top-0.5 size-2 -translate-x-1/2 rounded-full border-2 ring-2 ring-card";

/**
 * Kartu hitung mundur: angka besar berwarna mawar dan garis waktu tahap
 * 12/9/6/3 bulan sebelum hari H. Mawar hanya dipakai di sini.
 */
export async function CountdownCard({
  days,
  dateLabel,
  timeline,
  note,
  size = "md",
  className,
}: {
  days: number;
  dateLabel: string;
  timeline: Timeline;
  note?: string;
  size?: "md" | "lg";
  className?: string;
}) {
  const t = await getTranslations("dashboard.countdown");
  return (
    <section
      aria-label={t("label")}
      className={cn("rounded-2xl border bg-card p-4 shadow-card md:px-6", className)}
    >
      <div className="flex items-center gap-4">
        <span
          className={cn(
            "font-heading leading-none font-extrabold text-rose",
            size === "lg" ? "text-[4.5rem] md:text-[6rem]" : "text-5xl md:text-[3.5rem]",
          )}
        >
          {Math.max(days, 0)}
        </span>
        <span className="flex flex-col">
          <span className="font-heading text-lg leading-snug font-extrabold md:text-2xl">
            {days < 0 ? t("past") : days === 0 ? t("today") : t("unit")}
          </span>
          <span className="text-muted-foreground">{dateLabel}</span>
          {note ? <span className="text-muted-foreground">{note}</span> : null}
        </span>
      </div>
      <CountdownTimeline timeline={timeline} className="mt-3" />
    </section>
  );
}

/** Garis waktu tahap 12/9/6/3 bulan sebelum hari H, dipakai kartu dan petak beranda. */
export async function CountdownTimeline({
  timeline,
  className,
}: {
  timeline: Timeline;
  className?: string;
}) {
  const t = await getTranslations("dashboard.countdown");
  const stageLabels = STAGE_MONTHS.map((months) =>
    months === 0 ? t("dayH") : t("stage", { months }),
  );
  return (
    <div role="img" aria-label={t("timeline")} className={className}>
      <div className="relative h-3">
        <span className="absolute inset-x-0 top-1 h-1 rounded-sm bg-track" />
        <span
          className="absolute top-1 left-0 h-1 rounded-sm bg-primary"
          style={{ width: `${timeline.today}%` }}
        />
        {timeline.stages.map((position, index) => (
          <span
            key={STAGE_MONTHS[index]}
            className={cn(
              STAGE_CLASS,
              position <= timeline.today ? "border-primary bg-primary" : "border-input bg-card",
            )}
            style={{ left: `${position}%` }}
          />
        ))}
        <span
          className="absolute top-0 size-3 -translate-x-1/2 rounded-full bg-rose ring-2 ring-card"
          style={{ left: `${timeline.today}%` }}
        />
      </div>
      <div className="relative mt-1 h-4 text-xs leading-4 text-muted-foreground">
        {timeline.stages.map((position, index) => (
          <span
            key={STAGE_MONTHS[index]}
            className={cn(
              "absolute top-0 whitespace-nowrap",
              index === 0 && "left-0",
              index === STAGE_MONTHS.length - 1 && "right-0",
              index > 0 && index < STAGE_MONTHS.length - 1 && "-translate-x-1/2",
            )}
            style={
              index > 0 && index < STAGE_MONTHS.length - 1 ? { left: `${position}%` } : undefined
            }
          >
            {stageLabels[index]}
          </span>
        ))}
      </div>
    </div>
  );
}
