import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const TONES = {
  brand: { box: "bg-primary text-primary-foreground", ring: "focus-visible:after:ring-white" },
  peach: { box: "bg-tile-peach text-foreground", ring: "focus-visible:after:ring-foreground" },
  purple: { box: "bg-tile-purple text-foreground", ring: "focus-visible:after:ring-foreground" },
  yellow: { box: "bg-tile-yellow text-foreground", ring: "focus-visible:after:ring-foreground" },
  white: {
    box: "border border-border bg-card text-card-foreground",
    ring: "focus-visible:after:ring-foreground",
  },
} as const;

export type BentoTone = keyof typeof TONES;

/**
 * Petak beranda. Seluruh petak bisa diklik lewat tautan pada judulnya
 * (after:inset-0), jadi pembaca layar tetap mendengar satu tautan bernama.
 */
export function BentoTile({
  label,
  href,
  tone,
  wide,
  icon: Icon,
  children,
}: {
  label: string;
  href: string;
  tone: BentoTone;
  wide: boolean;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section
      className={cn(
        "relative flex min-w-0 flex-col gap-2 rounded-3xl p-5 shadow-card",
        TONES[tone].box,
        wide && "col-span-2",
      )}
    >
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 -rotate-6 items-center justify-center rounded-full bg-white text-brand-text shadow-card"
        >
          <Icon className="size-5" strokeWidth={1.75} />
        </span>
        <h2 className="text-sm font-bold">
          <Link
            href={href}
            className={cn(
              "outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:ring-4",
              TONES[tone].ring,
            )}
          >
            {label}
          </Link>
        </h2>
      </div>
      {children}
    </section>
  );
}
