import Link from "next/link";
import { Heart } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { CSSProperties } from "react";
import { buttonVariants } from "@/components/ui/button";
import { brand } from "@/config/brand";
import { FeatureBento } from "@/features/landing/feature-bento";
import { HeroStage } from "@/features/landing/hero-stage";
import { ModuleMarquee } from "@/features/landing/module-marquee";
import { cn } from "@/lib/utils";

const CTA = "h-12 px-6 text-base";
const delay = (seconds: number) => ({ "--d": `${seconds}s` }) as CSSProperties;

export default async function HomePage() {
  const t = await getTranslations("home");
  const steps = [
    { title: t("steps.one.title"), body: t("steps.one.body") },
    { title: t("steps.two.title"), body: t("steps.two.body", { brand: brand.name }) },
    { title: t("steps.three.title"), body: t("steps.three.body") },
  ];
  return (
    <div className="flex flex-1 flex-col overflow-x-clip">
      <header className="sticky top-0 z-20 border-b border-line-2 bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-290 items-center justify-between px-4 md:px-10">
          <span className="flex items-center gap-2 font-heading text-[1.375rem] leading-none font-extrabold">
            <span
              aria-hidden="true"
              className="flex size-8 -rotate-6 items-center justify-center rounded-full bg-primary text-primary-foreground"
            >
              <Heart className="size-4" strokeWidth={2} fill="currentColor" />
            </span>
            {brand.name}
          </span>
          <nav className="flex items-center gap-1">
            <Link href="/masuk" className="flex min-h-11 items-center px-3 font-semibold">
              {t("signIn")}
            </Link>
            <Link href="/daftar" className={buttonVariants()}>
              {t("signUp")}
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto flex w-full max-w-290 flex-wrap items-center justify-between gap-x-16 gap-y-14 px-4 pt-12 pb-14 md:px-10 md:pt-16 md:pb-20">
          <div className="max-w-140 min-w-0 flex-[1_1_28rem]">
            <h1
              className="lp-rise font-heading text-[2.5rem] leading-[1.04] font-extrabold tracking-[-0.02em] text-balance md:text-6xl"
              style={delay(0)}
            >
              {t.rich("headline", { mark: (chunks) => <span className="lp-mark">{chunks}</span> })}
            </h1>
            <p
              className="lp-rise mt-6 max-w-110 text-base leading-normal text-pretty text-muted-foreground md:text-lg"
              style={delay(0.12)}
            >
              {t("lead")}
            </p>
            <div className="lp-rise mt-8 flex flex-wrap gap-3" style={delay(0.24)}>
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
          <HeroStage />
        </section>

        <ModuleMarquee />

        <FeatureBento />

        <section aria-labelledby="langkah" className="border-t border-line-2">
          <div className="mx-auto max-w-290 px-4 py-16 md:px-10 md:py-24">
            <h2
              id="langkah"
              className="mb-12 max-w-[20ch] font-heading text-3xl leading-[1.1] font-extrabold tracking-[-0.01em] text-balance md:text-[2.75rem]"
            >
              {t("steps.title")}
            </h2>
            <ol className="flex flex-col gap-10 md:flex-row md:gap-12">
              {steps.map((step, index) => (
                <li
                  key={step.title}
                  className="lp-reveal min-w-0 flex-1 border-t border-input pt-6"
                >
                  <span
                    aria-hidden="true"
                    className="flex size-16 -rotate-6 items-center justify-center rounded-full bg-primary font-heading text-3xl leading-none font-extrabold text-primary-foreground shadow-card"
                  >
                    {index + 1}
                  </span>
                  <h3 className="mt-5 font-heading text-2xl leading-tight font-extrabold">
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

        <section className="px-4 pb-16 md:px-10 md:pb-24">
          <div className="relative mx-auto flex max-w-290 flex-col items-start justify-between gap-8 overflow-hidden rounded-3xl bg-nav px-6 py-14 md:flex-row md:items-center md:gap-12 md:px-14 md:py-16">
            <Heart
              aria-hidden="true"
              className="lp-float absolute -top-6 right-24 size-28 text-nav-active opacity-60 [--r:12deg]"
              strokeWidth={1.25}
              fill="currentColor"
            />
            <Heart
              aria-hidden="true"
              className="lp-float absolute -right-4 -bottom-8 size-36 text-btn-soft opacity-40 [--r:-10deg]"
              strokeWidth={1.25}
              fill="currentColor"
              style={delay(1.6)}
            />
            <h2 className="relative max-w-[18ch] font-heading text-3xl leading-[1.1] font-extrabold tracking-[-0.01em] text-balance text-nav-text md:text-[2.75rem]">
              {t("closing")}
            </h2>
            <Link
              href="/daftar"
              className={cn(buttonVariants({ className: CTA }), "relative shrink-0")}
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
    </div>
  );
}
