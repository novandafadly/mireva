import {
  CalendarClock,
  Check,
  Heart,
  Images,
  ListChecks,
  Mail,
  QrCode,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { CSSProperties, ReactNode } from "react";
import { CategoryIcon } from "@/features/budget/category-icon";
import { cn } from "@/lib/utils";

const TONES = {
  white: {
    box: "border border-border bg-card text-card-foreground",
    body: "text-muted-foreground",
  },
  peach: { box: "bg-tile-peach text-foreground", body: "text-muted-foreground" },
  purple: { box: "bg-tile-purple text-foreground", body: "text-muted-foreground" },
  yellow: { box: "bg-tile-yellow text-foreground", body: "text-muted-foreground" },
  brand: { box: "bg-primary text-primary-foreground", body: "text-primary-foreground" },
} as const;

type Tone = keyof typeof TONES;

function Tile({
  tone,
  span,
  icon: Icon,
  title,
  body,
  children,
}: {
  tone: Tone;
  span: string;
  icon: LucideIcon;
  title: string;
  body: string;
  children: ReactNode;
}) {
  return (
    <article
      className={cn(
        "lp-tile lp-reveal flex min-w-0 flex-col gap-5 rounded-3xl p-6 shadow-card md:p-8",
        TONES[tone].box,
        span,
      )}
    >
      <div className="flex flex-col gap-2">
        <span
          aria-hidden="true"
          className="mb-1 flex size-11 -rotate-6 items-center justify-center rounded-full bg-white text-brand-text shadow-card"
        >
          <Icon className="size-5" strokeWidth={1.75} />
        </span>
        <h3 className="font-heading text-2xl leading-tight font-extrabold">{title}</h3>
        <p className={cn("max-w-[34ch] text-base leading-normal text-pretty", TONES[tone].body)}>
          {body}
        </p>
      </div>
      <div aria-hidden="true" className="mt-auto">
        {children}
      </div>
    </article>
  );
}

const BUDGET_ROWS = [
  { key: "a", icon: "gedung", percent: 78, chip: "bg-tile-peach" },
  { key: "b", icon: "katering", percent: 52, chip: "bg-tile-purple" },
  { key: "c", icon: "gaun", percent: 30, chip: "bg-tile-yellow" },
] as const;

const RUNDOWN_TIMES = { a: "08.00", b: "11.00", c: "13.30" } as const;

/** Bento fitur. Isi tiap petak adalah contoh tetap, bukan data pengguna. */
export async function FeatureBento() {
  const t = await getTranslations("home");
  const wait = (seconds: number) => ({ "--d": `${seconds}s` }) as CSSProperties;
  return (
    <section id="fitur" aria-labelledby="fitur-judul" className="border-t border-line-2">
      <div className="mx-auto max-w-290 px-4 py-16 md:px-10 md:py-24">
        <h2
          id="fitur-judul"
          className="mb-10 max-w-[18ch] font-heading text-3xl leading-[1.1] font-extrabold tracking-[-0.01em] text-balance md:mb-14 md:text-[2.75rem]"
        >
          {t("features.title")}
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:gap-5">
          <Tile
            tone="white"
            span="md:col-span-7"
            icon={Wallet}
            title={t("features.budget.title")}
            body={t("features.budget.body")}
          >
            <ul className="flex flex-col gap-3">
              {BUDGET_ROWS.map((row) => (
                <li key={row.key} className="flex items-center gap-3">
                  <span
                    className={cn(
                      "flex size-10 shrink-0 -rotate-6 items-center justify-center rounded-full text-foreground",
                      row.chip,
                    )}
                  >
                    <CategoryIcon name={row.icon} className="size-5" />
                  </span>
                  <span className="w-24 shrink-0 font-semibold">
                    {t(`features.budget.rows.${row.key}`)}
                  </span>
                  <span className="h-3 flex-1 overflow-hidden rounded-sm bg-track">
                    <span
                      className="lp-bar block h-full rounded-sm bg-primary"
                      style={{ width: `${row.percent}%` }}
                    />
                  </span>
                </li>
              ))}
            </ul>
          </Tile>

          <Tile
            tone="peach"
            span="md:col-span-5"
            icon={ListChecks}
            title={t("features.checklist.title")}
            body={t("features.checklist.body")}
          >
            <ul className="flex flex-col gap-3">
              {(["a", "b", "c"] as const).map((key, index) => (
                <li
                  key={key}
                  className="flex items-center gap-3 rounded-2xl bg-white/70 px-3 py-2.5 font-semibold"
                >
                  <span
                    className={cn(
                      "lp-pop flex size-6 shrink-0 items-center justify-center rounded-full border-2",
                      index < 2
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input bg-card",
                    )}
                    style={wait(0.2 + index * 0.25)}
                  >
                    {index < 2 ? <Check className="size-3.5" strokeWidth={3} /> : null}
                  </span>
                  {t(`features.checklist.items.${key}`)}
                </li>
              ))}
            </ul>
          </Tile>

          <Tile
            tone="purple"
            span="md:col-span-4"
            icon={CalendarClock}
            title={t("features.rundown.title")}
            body={t("features.rundown.body")}
          >
            <ol className="relative flex flex-col gap-3 border-l-2 border-input pl-5">
              {(["a", "b", "c"] as const).map((key) => (
                <li key={key} className="relative flex items-baseline gap-3">
                  <span className="absolute top-1.5 -left-[1.6875rem] size-3 rounded-full border-2 border-primary bg-card" />
                  <span className="font-mono text-sm text-muted-foreground">
                    {RUNDOWN_TIMES[key]}
                  </span>
                  <span className="font-semibold">{t(`features.rundown.items.${key}`)}</span>
                </li>
              ))}
            </ol>
          </Tile>

          <Tile
            tone="yellow"
            span="md:col-span-4"
            icon={Mail}
            title={t("features.guests.title")}
            body={t("features.guests.body")}
          >
            <div className="relative h-24">
              <span className="lp-float absolute top-0 left-0 flex size-24 items-center justify-center rounded-2xl bg-white shadow-card [--r:-4deg]">
                <QrCode className="size-14" strokeWidth={1.5} />
              </span>
              <span
                className="lp-float absolute top-8 left-20 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-card [--r:6deg]"
                style={wait(1.4)}
              >
                <Mail className="size-6" strokeWidth={1.75} />
              </span>
            </div>
          </Tile>

          <Tile
            tone="brand"
            span="md:col-span-4"
            icon={Images}
            title={t("features.album.title")}
            body={t("features.album.body")}
          >
            <div className="relative h-24">
              {[
                { icon: Images, cls: "left-0 -rotate-6", wait: 0 },
                { icon: Heart, cls: "left-16 rotate-3", wait: 0.9 },
                { icon: Mail, cls: "left-32 -rotate-3", wait: 1.8 },
              ].map(({ icon: Icon, cls, wait: w }) => (
                <span
                  key={cls}
                  className={cn(
                    "lp-float absolute top-2 flex size-20 items-center justify-center rounded-2xl bg-white text-brand-text shadow-card",
                    cls,
                  )}
                  style={wait(w)}
                >
                  <Icon className="size-8" strokeWidth={1.5} />
                </span>
              ))}
            </div>
          </Tile>
        </div>
        <p className="mt-6 text-xs leading-4 text-muted-foreground">{t("features.sampleNote")}</p>
      </div>
    </section>
  );
}
