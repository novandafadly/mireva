import Link from "next/link";
import type { ReactNode } from "react";
import { brand } from "@/config/brand";
import { BrandMark } from "@/features/landing/brand-mark";
import { instrumentSerif } from "@/features/landing/editorial-shell";
import { cn } from "@/lib/utils";

/**
 * Kerangka halaman auth (/masuk, /daftar, /lupa-sandi, /atur-sandi, /gabung)
 * selaras dengan gaya editorial pintu publik D-040 tanpa mengubah token /app.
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
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <BrandMark size={28} />
            <span
              className="text-[1.0625rem] font-semibold tracking-[-0.02em]"
              style={{ color: "var(--lp-ink)" }}
            >
              {brand.name}
            </span>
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

      <main className="mx-auto flex w-full max-w-[27.5rem] flex-1 flex-col justify-center gap-6 px-5 py-12 md:px-0 md:py-16">
        <header className="text-center">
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

        <section className="lp-auth-surface lp-panel flex flex-col gap-4 p-6 md:p-7">
          {children}
        </section>

        {footer ? (
          <section
            className="lp-card flex items-center justify-between gap-3 py-1 pr-3 pl-5 text-sm"
            style={{ backgroundColor: "var(--lp-surface-raised)" }}
          >
            {footer}
          </section>
        ) : null}
      </main>
    </div>
  );
}

/** Tautan aksen editorial 44px untuk kartu sekunder dan tautan kecil auth. */
export const authLinkClass =
  "inline-flex min-h-11 items-center gap-0.5 font-medium whitespace-nowrap text-[color:var(--lp-accent-ink)] transition-opacity hover:opacity-75";
