import {
  CalendarClock,
  Camera,
  Gift,
  HeartHandshake,
  Images,
  ListChecks,
  Mail,
  Package,
  UserCheck,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";

/** Urutan ikon mengikuti `home.modules` di messages. */
const ICONS: readonly LucideIcon[] = [
  ListChecks,
  Wallet,
  CalendarClock,
  UserCheck,
  Mail,
  Images,
  Package,
  Camera,
  Gift,
  HeartHandshake,
];
const TONES = ["bg-tile-peach", "bg-tile-purple", "bg-tile-yellow", "bg-card"] as const;

function Chips({
  names,
  className,
  hidden,
}: {
  names: readonly string[];
  className?: string;
  hidden?: boolean;
}) {
  return (
    <ul className={cn("lp-marquee-list", className)} aria-hidden={hidden ? "true" : undefined}>
      {names.map((name, index) => {
        const Icon = ICONS[index % ICONS.length]!;
        return (
          <li
            key={name}
            className={cn(
              "flex items-center gap-2 rounded-full border border-border py-1.5 pr-4 pl-2 font-semibold whitespace-nowrap shadow-card",
              TONES[index % TONES.length],
            )}
          >
            <span
              aria-hidden="true"
              className="flex size-8 -rotate-6 items-center justify-center rounded-full bg-white text-brand-text"
            >
              <Icon className="size-4" strokeWidth={1.75} />
            </span>
            {name}
          </li>
        );
      })}
    </ul>
  );
}

/** Pita modul. Dengan gerak dikurangi, salinan kedua hilang dan daftar jadi baris yang melipat. */
export async function ModuleMarquee() {
  const t = await getTranslations("home");
  const names = t.raw("modules") as string[];
  return (
    <section aria-label={t("modulesLabel")} className="lp-marquee py-4">
      <div className="lp-marquee-track mx-auto max-w-290 px-4 md:px-10">
        <Chips names={names} />
        <Chips names={names} className="lp-marquee-copy" hidden />
      </div>
    </section>
  );
}
