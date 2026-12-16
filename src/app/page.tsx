import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { HTag } from "@/components/h-tag";
import { buttonVariants } from "@/components/ui/button";
import { brand } from "@/config/brand";
import { CountdownCard } from "@/features/dashboard/countdown-card";
import { countdownTimeline } from "@/features/dashboard/timeline";
import { cn } from "@/lib/utils";

const CTA = "h-12 px-6 text-base";

/** Contoh tetap, bukan data pengguna: tanggal dan hitung mundur sengaja dibekukan. */
const SAMPLE = { days: 112, timeline: countdownTimeline("2027-03-14", "2026-11-22") };

export default async function HomePage() {
  const t = await getTranslations("home");
  const steps = [
    { title: t("steps.one.title"), body: t("steps.one.body") },
    { title: t("steps.two.title"), body: t("steps.two.body", { brand: brand.name }) },
    { title: t("steps.three.title"), body: t("steps.three.body") },
  ];
  return (
    <>
      <header className="flex h-16 items-center justify-between bg-nav pr-4 pl-4 md:pr-8 md:pl-10">
        <span className="font-heading text-[1.375rem] leading-none font-extrabold text-white">
          {brand.name}
        </span>
        <nav className="flex items-center gap-1">
          <Link href="/masuk" className="flex min-h-11 items-center px-3 font-semibold text-white">
            {t("signIn")}
          </Link>
          <Link href="/daftar" className={buttonVariants({ variant: "outline" })}>
            {t("signUp")}
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto flex w-full max-w-290 flex-wrap items-center justify-between gap-x-16 gap-y-12 px-4 pt-12 pb-16 md:px-10 md:pt-16 md:pb-20">
          <div className="max-w-140 min-w-0 flex-[1_1_28rem]">
            <h1 className="font-heading text-[2.5rem] leading-[1.04] font-extrabold tracking-[-0.02em] text-balance md:text-6xl">
              {t("headline")}
            </h1>
            <p className="mt-6 max-w-110 text-base leading-normal text-pretty text-muted-foreground md:text-lg">
              {t("lead")}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/daftar" className={buttonVariants({ className: CTA })}>
                {t("signUp")}
              </Link>
              <Link
                href="/masuk"
                className={buttonVariants({ variant: "outline", className: CTA })}
              >
                {t("signIn")}
              </Link>
            </div>
          </div>

          <div className="max-w-120 min-w-0 flex-[1_1_28rem]">
            <div inert aria-hidden="true" className="flex flex-col items-start gap-4">
              <CountdownCard
                size="lg"
                days={SAMPLE.days}
                dateLabel={t("sample.date")}
                timeline={SAMPLE.timeline}
                className="w-full px-8 py-6"
              />
              <section className="w-full rounded-2xl border bg-card px-6 py-4 shadow-card md:w-110 md:self-end">
                <p className="font-heading text-lg leading-snug font-extrabold">
                  {t("sample.focus")}
                </p>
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
            </div>
            <p className="mt-3 text-right text-xs leading-4 text-muted-foreground">
              {t("sample.label")}
            </p>
          </div>
        </section>

        <section aria-labelledby="langkah" className="border-t border-line-2">
          <div className="mx-auto max-w-290 px-4 py-16 md:px-10 md:py-24">
            <h2
              id="langkah"
              className="mb-12 font-heading text-3xl leading-[1.1] font-extrabold tracking-[-0.01em] text-balance md:text-[2.75rem]"
            >
              {t("steps.title")}
            </h2>
            <ol className="flex flex-col gap-10 md:flex-row md:gap-12">
              {steps.map((step, index) => (
                <li key={step.title} className="min-w-0 flex-1 border-t border-input pt-6">
                  <span
                    aria-hidden="true"
                    className="block font-heading text-7xl leading-none font-extrabold text-brand-text"
                  >
                    {index + 1}
                  </span>
                  <h3 className="mt-4 font-heading text-2xl leading-tight font-extrabold">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-base leading-normal text-pretty text-muted-foreground">
                    {step.body}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="bg-nav">
          <div className="mx-auto flex max-w-290 flex-col items-start justify-between gap-8 px-4 py-16 md:flex-row md:items-center md:gap-12 md:px-10 md:py-20">
            <h2 className="font-heading text-3xl leading-[1.1] font-extrabold tracking-[-0.01em] text-balance text-white md:text-[2.75rem]">
              {t("closing")}
            </h2>
            <Link
              href="/daftar"
              className={cn(buttonVariants({ variant: "outline", className: CTA }), "shrink-0")}
            >
              {t("signUp")}
            </Link>
          </div>
        </section>
      </main>

      <footer className="mt-auto flex flex-wrap items-center justify-between gap-4 border-t border-line-2 px-4 py-5 text-sm text-muted-foreground md:px-10">
        <span>© {brand.name}</span>
        <nav className="flex flex-wrap gap-5" aria-label={t("legalNav")}>
          <Link href="/privasi" className="hover:text-foreground">
            {t("privacy")}
          </Link>
          <Link href="/syarat" className="hover:text-foreground">
            {t("terms")}
          </Link>
          <Link href="/status" className="hover:text-foreground">
            Status
          </Link>
        </nav>
      </footer>
    </>
  );
}
