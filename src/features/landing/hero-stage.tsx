import { AlertCircle, Camera, Gift, Heart } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { CSSProperties } from "react";
import { HTag } from "@/components/h-tag";
import { CountdownCard } from "@/features/dashboard/countdown-card";
import { countdownTimeline } from "@/features/dashboard/timeline";
import { cn } from "@/lib/utils";

/** Contoh tetap, bukan data pengguna: tanggal dan hitung mundur sengaja dibekukan. */
const SAMPLE = { days: 112, timeline: countdownTimeline("2027-03-14", "2026-11-22") };

const delay = (seconds: number) => ({ "--d": `${seconds}s` }) as CSSProperties;

function Sticker({
  icon: Icon,
  className,
  tilt,
  wait,
}: {
  icon: typeof Heart;
  className: string;
  tilt: number;
  wait: number;
}) {
  return (
    <span
      className={cn(
        "lp-float absolute flex size-14 items-center justify-center rounded-full shadow-card md:size-16",
        className,
      )}
      style={{ "--r": `${tilt}deg`, "--d": `${wait}s` } as CSSProperties}
    >
      <Icon className="size-7" strokeWidth={1.75} />
    </span>
  );
}

/** Panggung hero: kartu contoh Beranda yang miring dan stiker yang melayang. Hiasan, jadi disembunyikan dari pembaca layar. */
export async function HeroStage() {
  const t = await getTranslations("home");
  return (
    <div className="relative max-w-120 min-w-0 flex-[1_1_28rem] pb-2">
      <span
        aria-hidden="true"
        className="lp-glow absolute -inset-8 -z-10 rounded-full md:-inset-16"
      />
      <div inert aria-hidden="true" className="relative flex flex-col items-start gap-4">
        <div className="lp-rise w-full -rotate-2" style={delay(0.15)}>
          <CountdownCard
            size="lg"
            days={SAMPLE.days}
            dateLabel={t("sample.date")}
            timeline={SAMPLE.timeline}
            className="w-full px-8 py-6"
          />
        </div>
        <section
          className="lp-rise w-full rotate-2 rounded-2xl border bg-card px-6 py-4 shadow-card md:w-110 md:self-end"
          style={delay(0.35)}
        >
          <p className="font-heading text-lg leading-snug font-extrabold">{t("sample.focus")}</p>
          <ul className="mt-1">
            <li className="flex min-h-13 items-center gap-3 py-2">
              <span className="flex-1 font-semibold">{t("sample.items.a")}</span>
              <span className="inline-flex items-center gap-1 font-semibold whitespace-nowrap text-late">
                <AlertCircle className="size-4" strokeWidth={1.5} />
                {t("sample.late")}
              </span>
            </li>
            {(["b", "c"] as const).map((key, index) => (
              <li
                key={key}
                className="flex min-h-13 items-center gap-3 border-t border-line-2 py-2"
              >
                <span className="flex-1 font-semibold">{t(`sample.items.${key}`)}</span>
                <span className="inline-flex items-center gap-2 whitespace-nowrap">
                  {index === 0 ? t("sample.dateA") : t("sample.dateB")}
                  <HTag days={index === 0 ? 110 : 108} />
                </span>
              </li>
            ))}
          </ul>
        </section>
        <Sticker
          icon={Heart}
          tilt={-8}
          wait={0}
          className="-top-5 right-2 bg-primary text-primary-foreground md:-right-4"
        />
        <Sticker
          icon={Camera}
          tilt={7}
          wait={1.2}
          className="top-[46%] -left-8 bg-tile-purple text-foreground max-md:hidden"
        />
        <Sticker
          icon={Gift}
          tilt={-5}
          wait={2.1}
          className="right-0 -bottom-4 bg-tile-yellow text-foreground md:-right-6"
        />
      </div>
      <p className="mt-6 text-right text-xs leading-4 text-muted-foreground">{t("sample.label")}</p>
    </div>
  );
}
