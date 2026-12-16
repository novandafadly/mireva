import Link from "next/link";
import type { ReactNode } from "react";
import { brand } from "@/config/brand";

/**
 * Kerangka halaman auth: pita hijau dengan judul, kartu formulir yang menimpa
 * pita, lalu kartu tautan sekunder. Satu kolom, nyaman di layar HP.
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
    <div className="flex flex-1 flex-col">
      <div className="bg-nav">
        <div className="flex h-14 items-center px-4 md:h-16 md:px-10">
          <Link
            href="/"
            className="font-heading text-xl leading-none font-extrabold text-white md:text-[1.375rem]"
          >
            {brand.name}
          </Link>
        </div>
        <div className="mx-auto w-full max-w-110 px-4 pt-3 pb-20 md:px-0 md:pb-24">
          <h1 className="font-heading text-3xl leading-tight font-extrabold text-balance text-white">
            {title}
          </h1>
          {subtitle ? <p className="mt-2 text-pretty text-nav-text">{subtitle}</p> : null}
        </div>
      </div>
      <main className="relative mx-auto -mt-14 flex w-full max-w-110 flex-col gap-3 px-4 pb-10 md:px-0">
        <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-card">
          {children}
        </section>
        {footer ? (
          <section className="flex items-center justify-between gap-3 rounded-2xl border bg-card py-0 pr-2 pl-5 shadow-card">
            {footer}
          </section>
        ) : null}
      </main>
    </div>
  );
}

/** Tautan teks hijau 44px untuk kartu sekunder dan tautan kecil. */
export const authLinkClass =
  "inline-flex min-h-11 items-center gap-0.5 font-semibold whitespace-nowrap text-brand-text";
