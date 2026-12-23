import Image from "next/image";
import Link from "next/link";
import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { BotanicalFlourish } from "@/components/botanical-flourish";
import { brand } from "@/config/brand";
import { BrandMark } from "@/features/landing/brand-mark";
import { instrumentSerif } from "@/features/landing/editorial-shell";
import { cn } from "@/lib/utils";

const AUTH_HIGHLIGHTS = [
  "Anggaran, vendor, dan jadwal DP terhubung otomatis",
  "Undangan personal per sesi dengan konfirmasi RSVP",
  "Mode kru Hari H tetap berjalan walau sinyal lemah",
] as const;

/**
 * Kerangka halaman auth (/masuk, /daftar, /lupa-sandi, /atur-sandi, /gabung)
 * selaras dengan gaya Plum, Cream & Lime D-042.
 */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div
      className={cn("lp-editorial flex flex-1 flex-col overflow-x-clip", instrumentSerif.variable)}
    >
      <header
        className="border-b"
        style={{
          borderColor: "var(--lp-line-soft)",
          backgroundColor: "var(--lp-header-bg)",
        }}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 md:px-10">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2.5"
            style={{ color: "var(--lp-ink)" }}
          >
            <BrandMark size={26} />
            <span className="lp-display text-[1.5rem] leading-none font-normal">{brand.name}</span>
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <Link
              href="/harga"
              className="transition-opacity hover:opacity-70"
              style={{ color: "var(--lp-ink-2)" }}
            >
              Harga
            </Link>
            <Link
              href="/"
              className="hidden transition-opacity hover:opacity-70 sm:inline"
              style={{ color: "var(--lp-ink-2)" }}
            >
              Beranda
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-5 py-10 md:px-10 md:py-14">
        <div className="grid w-full max-w-[27.5rem] grid-cols-1 gap-8 lg:max-w-none lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-12">
          <aside
            className="relative hidden min-h-[34rem] flex-col justify-between overflow-hidden rounded-3xl p-10 lg:flex"
            style={{
              backgroundColor: "var(--lp-dark-panel)",
              color: "var(--lp-dark-ink)",
              boxShadow: "var(--lp-shadow-frame)",
            }}
            aria-hidden="true"
          >
            <Image
              src="/images/landing/studio-padang.webp"
              alt=""
              fill
              sizes="(min-width: 1024px) 50vw, 0px"
              unoptimized
              className="object-cover object-[80%_24%] opacity-55"
            />
            <div className="absolute inset-0" style={{ background: "var(--lp-hero-fade)" }} />
            <BotanicalFlourish className="absolute -right-8 -bottom-8 w-56 opacity-75" />

            <div className="relative flex items-center gap-2.5">
              <BrandMark size={24} />
              <span className="font-mono text-xs tracking-wide" style={{ color: "var(--lp-lime)" }}>
                Ruang perencanaan {brand.name}
              </span>
            </div>

            <div className="relative max-w-md">
              <p className="lp-display text-[2.75rem] leading-[1.05] font-normal">
                Rencana jelas,{" "}
                <em className="italic" style={{ color: "var(--lp-lime)" }}>
                  hati tenang.
                </em>
              </p>
              <p className="mt-4 text-sm leading-relaxed" style={{ color: "var(--lp-dark-muted)" }}>
                Satu ruang kerja tenang untuk menyusun anggaran, vendor, undangan digital, dan
                check-in Hari H bersama pasangan maupun keluarga.
              </p>
              <ul className="mt-6 space-y-3 text-sm">
                {AUTH_HIGHLIGHTS.map((item) => (
                  <li key={item} className="flex items-center gap-3">
                    <span
                      className="flex size-6 shrink-0 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: "var(--lp-lime)",
                        color: "var(--lp-lime-ink)",
                      }}
                    >
                      <Check className="size-3.5" strokeWidth={2.4} />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          <div className="mx-auto flex w-full max-w-[27.5rem] flex-col justify-center gap-6">
            <header className="text-center lg:text-left">
              <h1
                className="lp-display text-[2.25rem] leading-[1.08] font-normal text-balance md:text-[2.75rem]"
                style={{ color: "var(--lp-ink)" }}
              >
                {title}
              </h1>
              {subtitle ? (
                <p className="mt-2.5 text-sm text-pretty" style={{ color: "var(--lp-ink-2)" }}>
                  {subtitle}
                </p>
              ) : null}
            </header>

            <section className="lp-auth-surface lp-panel flex flex-col gap-4 rounded-3xl p-6 md:p-7">
              {children}
            </section>

            {footer ? (
              <section
                className="lp-card flex items-center justify-between gap-3 rounded-2xl py-1 pr-3 pl-5 text-sm"
                style={{ backgroundColor: "var(--lp-surface-raised)" }}
              >
                {footer}
              </section>
            ) : null}
          </div>
        </div>
      </main>
    </div>
  );
}

/** Tautan aksen editorial 44px untuk kartu sekunder dan tautan kecil auth. */
export const authLinkClass =
  "inline-flex min-h-11 items-center gap-0.5 font-medium whitespace-nowrap text-[color:var(--lp-accent-ink)] transition-opacity hover:opacity-75";
