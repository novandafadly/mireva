import { Instrument_Serif } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, QrCode } from "lucide-react";
import { getMessages, getTranslations } from "next-intl/server";
import type { CSSProperties } from "react";
import { brand } from "@/config/brand";
import { BrandMark } from "@/features/landing/brand-mark";
import { ConnectedSimulator } from "@/features/landing/connected-simulator";
import { FaqList } from "@/features/landing/faq-list";
import { ScrollMotion } from "@/features/landing/scroll-motion";
import { TemplateShowcase } from "@/features/landing/template-showcase";
import { WorkspacePreview } from "@/features/landing/workspace-preview";
import { formatRupiah } from "@/lib/money";
import { cn } from "@/lib/utils";

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-instrument-serif",
});

type StepItem = { num: string; title: string; body: string };
type FinanceRow = { title: string; meta: string; status: string; tone: "warn" | "late" | "ok" };

const FINANCE_AMOUNTS = [32_000_000, 12_500_000, 4_000_000] as const;

const FINANCE_TONE_COLOR: Record<FinanceRow["tone"], string> = {
  warn: "var(--lp-warn)",
  late: "var(--lp-late)",
  ok: "var(--lp-ok)",
};

const enterDelay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

export default async function HomePage() {
  const [t, messages] = await Promise.all([getTranslations("home"), getMessages()]);
  const interpolate = (text: string) => text.replaceAll("{brand}", brand.name);

  const steps = t.raw("steps.items") as StepItem[];
  const financeRows = t.raw("finance.rows") as FinanceRow[];
  const financeBullets = t.raw("finance.bullets") as string[];
  const freeFeatures = t.raw("pricing.free.features") as string[];
  const paidFeatures = t.raw("pricing.paid.features") as string[];
  const simulatorCopy = messages.home.simulator;
  const invitationCopy = messages.home.invitation;

  const trustItems = [
    t("trust.rupiah"),
    t("trust.whatsapp"),
    t("trust.privacy"),
    t("trust.noCustody"),
  ];

  return (
    <div
      id="top"
      className={cn("lp-editorial flex flex-1 flex-col overflow-x-clip", instrumentSerif.variable)}
    >
      <ScrollMotion />
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          borderColor: "var(--lp-line-soft)",
          backgroundColor: "var(--lp-header-bg)",
        }}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 md:px-10">
          <Link href="#top" className="flex shrink-0 items-center gap-2.5">
            <BrandMark size={28} />
            <span
              className="text-[1.0625rem] font-semibold tracking-[-0.02em]"
              style={{ color: "var(--lp-ink)" }}
            >
              {brand.name}
            </span>
          </Link>

          <nav aria-label={t("navLabel")} className="hidden items-center gap-7 text-sm md:flex">
            <a
              href="#simulasi"
              className="transition-opacity hover:opacity-70"
              style={{ color: "var(--lp-ink-2)" }}
            >
              {t("nav.howItWorks")}
            </a>
            <a
              href="#keuangan"
              className="transition-opacity hover:opacity-70"
              style={{ color: "var(--lp-ink-2)" }}
            >
              {t("nav.finance")}
            </a>
            <a
              href="#undangan"
              className="transition-opacity hover:opacity-70"
              style={{ color: "var(--lp-ink-2)" }}
            >
              {t("nav.invitation")}
            </a>
            <a
              href="#hari-h"
              className="transition-opacity hover:opacity-70"
              style={{ color: "var(--lp-ink-2)" }}
            >
              {t("nav.dayH")}
            </a>
            <Link
              href="/harga"
              className="transition-opacity hover:opacity-70"
              style={{ color: "var(--lp-ink-2)" }}
            >
              {t("nav.pricing")}
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/masuk"
              className="inline-flex min-h-9 items-center px-3 text-sm font-medium transition-opacity hover:opacity-70"
              style={{ color: "var(--lp-ink-2)" }}
            >
              {t("signIn")}
            </Link>
            <Link
              href="/daftar"
              className="lp-btn-primary inline-flex h-9 items-center px-4 text-sm font-medium whitespace-nowrap"
            >
              {t("signUp")}
            </Link>
          </div>
        </div>
        <div className="lp-scroll-progress" aria-hidden="true" />
      </header>

      <main>
        <section
          className="relative overflow-hidden border-b"
          style={{ borderColor: "var(--lp-line-soft)" }}
        >
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="lp-hero-parallax absolute inset-0">
              <Image
                src="/images/landing/hero-meja.webp"
                alt=""
                fill
                preload={true}
                unoptimized
                sizes="100vw"
                className="object-cover object-right-top opacity-30 sm:opacity-70 md:opacity-100"
              />
            </div>
            <div className="absolute inset-0" style={{ background: "var(--lp-hero-fade)" }} />
            <div
              className="absolute inset-x-0 bottom-0 h-32"
              style={{ background: "var(--lp-hero-bottom)" }}
            />
          </div>

          <div className="relative mx-auto max-w-6xl px-5 pt-14 pb-0 md:px-10 md:pt-24">
            <div className="lp-hero-copy-parallax max-w-[38rem]">
              <h1
                className="lp-enter lp-display text-[2.6rem] leading-[1.06] font-normal text-balance sm:text-[3.5rem] md:text-[4.25rem]"
                style={{ ...enterDelay(0), color: "var(--lp-ink)" }}
              >
                {t("headlineLine1")}
                <br />
                {t("headlineLine2")}
              </h1>
              <p
                className="lp-enter mt-5 max-w-[32rem] text-base leading-relaxed text-pretty md:mt-6 md:text-[1.125rem]"
                style={{ ...enterDelay(60), color: "var(--lp-ink-2)" }}
              >
                {t("lead")}
              </p>
              <div
                className="lp-enter mt-8 flex flex-wrap items-center gap-4"
                style={enterDelay(120)}
              >
                <Link
                  href="/daftar"
                  className="lp-btn-primary inline-flex h-12 items-center px-6 text-[0.9375rem] font-medium"
                >
                  {t("signUp")}
                </Link>
                <a
                  href="#simulasi"
                  className="inline-flex h-12 items-center gap-1.5 px-2 text-[0.9375rem] font-medium transition-opacity hover:opacity-70"
                  style={{ color: "var(--lp-ink)" }}
                >
                  {t("seeSimulator")}
                  <ArrowRight className="size-4" strokeWidth={1.6} aria-hidden="true" />
                </a>
              </div>
              <p
                className="lp-enter mt-4 text-xs"
                style={{ ...enterDelay(160), color: "var(--lp-ink-muted)" }}
              >
                {t("heroReassurance")}
              </p>
            </div>

            <WorkspacePreview />
          </div>
        </section>

        <section
          aria-label={t("nav.howItWorks")}
          className="border-b py-6"
          style={{
            borderColor: "var(--lp-line-soft)",
            backgroundColor: "var(--lp-surface-raised)",
          }}
        >
          <div
            className="mx-auto grid max-w-6xl grid-cols-1 gap-x-6 gap-y-3 px-5 text-xs sm:grid-cols-2 md:grid-cols-4 md:px-10"
            style={{ color: "var(--lp-ink-2)" }}
          >
            {trustItems.map((label) => (
              <div key={label} className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="size-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: "var(--lp-accent)" }}
                />
                <span>{label}</span>
              </div>
            ))}
          </div>
        </section>

        <ConnectedSimulator copy={simulatorCopy} />

        <section
          id="cara-kerja"
          aria-labelledby="langkah-judul"
          className="border-y py-20 md:py-24"
          style={{
            borderColor: "var(--lp-line-soft)",
            backgroundColor: "var(--lp-surface-raised)",
          }}
        >
          <div className="mx-auto max-w-6xl px-5 md:px-10">
            <div className="max-w-xl">
              <div className="font-mono text-xs" style={{ color: "var(--lp-accent-ink)" }}>
                {t("steps.eyebrow")}
              </div>
              <h2
                id="langkah-judul"
                className="lp-display mt-3 text-[2rem] leading-[1.12] font-normal text-balance md:text-[2.75rem]"
                style={{ color: "var(--lp-ink)" }}
              >
                {t("steps.title")}
              </h2>
            </div>

            <ol className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-4 md:gap-7">
              {steps.map((step, index) => (
                <li
                  key={step.num}
                  className="lp-reveal border-t pt-5"
                  style={{ borderColor: index === 0 ? "var(--lp-ink)" : "var(--lp-line)" }}
                >
                  <span
                    className="font-mono text-xs tabular-nums"
                    style={{ color: index === 0 ? "var(--lp-accent-ink)" : "var(--lp-ink-muted)" }}
                  >
                    {step.num}
                  </span>
                  <h3 className="mt-3 text-lg font-medium" style={{ color: "var(--lp-ink)" }}>
                    {step.title}
                  </h3>
                  <p
                    className="mt-2 text-sm leading-relaxed text-pretty"
                    style={{ color: "var(--lp-ink-2)" }}
                  >
                    {interpolate(step.body)}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="keuangan" aria-labelledby="keuangan-judul" className="py-20 md:py-28">
          <div className="mx-auto max-w-6xl px-5 md:px-10">
            <div className="grid grid-cols-1 items-center gap-12 md:grid-cols-12">
              <div className="lp-reveal-left md:col-span-6">
                <div className="lp-panel overflow-hidden">
                  <div
                    className="flex items-center justify-between border-b px-5 py-3.5"
                    style={{
                      borderColor: "var(--lp-line-soft)",
                      backgroundColor: "var(--lp-surface-raised)",
                    }}
                  >
                    <span className="text-xs font-medium" style={{ color: "var(--lp-ink)" }}>
                      {t("finance.cardTitle")}
                    </span>
                    <span
                      className="font-mono text-xs tabular-nums"
                      style={{ color: "var(--lp-ink-muted)" }}
                    >
                      {t("finance.cardMeta")}
                    </span>
                  </div>
                  <div className="px-5 text-sm">
                    {financeRows.map((row, index) => (
                      <div
                        key={row.title}
                        className="flex items-center justify-between gap-4 py-4"
                        style={
                          index > 0 ? { borderTop: "1px solid var(--lp-line-soft)" } : undefined
                        }
                      >
                        <div className="min-w-0">
                          <div className="font-medium" style={{ color: "var(--lp-ink)" }}>
                            {row.title}
                          </div>
                          <div className="mt-0.5 text-xs" style={{ color: "var(--lp-ink-muted)" }}>
                            {row.meta}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div
                            className="font-mono font-medium tabular-nums"
                            style={{
                              color: row.tone === "ok" ? "var(--lp-ink-muted)" : "var(--lp-ink)",
                            }}
                          >
                            {formatRupiah(FINANCE_AMOUNTS[index]!)}
                          </div>
                          <div
                            className="mt-0.5 text-xs font-medium"
                            style={{ color: FINANCE_TONE_COLOR[row.tone] }}
                          >
                            {row.status}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div
                    className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3.5 text-xs"
                    style={{
                      borderColor: "var(--lp-line-soft)",
                      backgroundColor: "var(--lp-surface-raised)",
                    }}
                  >
                    <span style={{ color: "var(--lp-ink-muted)" }}>{t("finance.footerLabel")}</span>
                    <span className="font-mono font-medium" style={{ color: "var(--lp-ink)" }}>
                      {t("finance.footerValue")}
                    </span>
                  </div>
                </div>
              </div>

              <div className="lp-reveal-right md:col-span-6">
                <div className="font-mono text-xs" style={{ color: "var(--lp-accent-ink)" }}>
                  {t("finance.eyebrow")}
                </div>
                <h2
                  id="keuangan-judul"
                  className="lp-display mt-3 text-[2rem] leading-[1.12] font-normal text-balance md:text-[2.5rem]"
                  style={{ color: "var(--lp-ink)" }}
                >
                  {t("finance.title")}
                </h2>
                <p
                  className="mt-4 text-[0.9375rem] leading-relaxed text-pretty"
                  style={{ color: "var(--lp-ink-2)" }}
                >
                  {t("finance.body")}
                </p>
                <ul className="mt-6 space-y-3 text-sm" style={{ color: "var(--lp-ink)" }}>
                  {financeBullets.map((item) => (
                    <li key={item} className="flex items-start gap-3">
                      <Check
                        className="mt-0.5 size-4 shrink-0"
                        strokeWidth={1.8}
                        style={{ color: "var(--lp-accent-ink)" }}
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <TemplateShowcase copy={invitationCopy} />

        <section id="hari-h" aria-labelledby="hari-h-judul" className="py-16 md:py-24">
          <div className="mx-auto max-w-6xl px-5 md:px-10">
            <div
              className="lp-reveal-scale overflow-hidden p-6 md:p-12"
              style={{
                backgroundColor: "var(--lp-dark-panel)",
                color: "var(--lp-dark-ink)",
                borderRadius: "var(--lp-radius-panel)",
              }}
            >
              <div className="grid grid-cols-1 items-center gap-10 md:grid-cols-12">
                <div className="md:col-span-6">
                  <div className="font-mono text-xs" style={{ color: "var(--lp-dark-muted)" }}>
                    {t("dayH.eyebrow")}
                  </div>
                  <h2
                    id="hari-h-judul"
                    className="lp-display mt-3 text-[2rem] leading-[1.12] font-normal text-balance md:text-[2.5rem]"
                    style={{ color: "var(--lp-dark-ink)" }}
                  >
                    {t("dayH.title")}
                  </h2>
                  <p
                    className="mt-4 text-[0.9375rem] leading-relaxed text-pretty"
                    style={{ color: "var(--lp-dark-muted)" }}
                  >
                    {t("dayH.body")}
                  </p>
                  <div
                    className="mt-7 grid grid-cols-2 gap-6 border-t pt-6 text-xs"
                    style={{ borderColor: "var(--lp-dark-line)" }}
                  >
                    <div>
                      <div className="font-medium" style={{ color: "var(--lp-dark-ink)" }}>
                        {t("dayH.backupTitle")}
                      </div>
                      <div
                        className="mt-1 leading-relaxed"
                        style={{ color: "var(--lp-dark-muted)" }}
                      >
                        {t("dayH.backupBody")}
                      </div>
                    </div>
                    <div>
                      <div className="font-medium" style={{ color: "var(--lp-dark-ink)" }}>
                        {t("dayH.readinessTitle")}
                      </div>
                      <div
                        className="mt-1 leading-relaxed"
                        style={{ color: "var(--lp-dark-muted)" }}
                      >
                        {t("dayH.readinessBody")}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="md:col-span-6">
                  <div
                    className="mx-auto max-w-md overflow-hidden border p-5 md:p-6"
                    style={{
                      backgroundColor: "var(--lp-dark-surface)",
                      borderColor: "var(--lp-dark-line)",
                      borderRadius: "var(--lp-radius-card)",
                    }}
                  >
                    <div
                      className="flex flex-wrap items-center justify-between gap-2 border-b pb-3.5 text-xs"
                      style={{ borderColor: "var(--lp-dark-line)" }}
                    >
                      <span className="font-medium" style={{ color: "var(--lp-dark-ink)" }}>
                        {t("dayH.cardGate")}
                      </span>
                      <span
                        className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 font-mono"
                        style={{
                          backgroundColor: "var(--lp-warn-bg)",
                          color: "var(--lp-warn)",
                        }}
                      >
                        <span
                          aria-hidden="true"
                          className="size-1.5 rounded-full"
                          style={{ backgroundColor: "var(--lp-warn)" }}
                        />
                        {t("dayH.offlineBadge")}
                      </span>
                    </div>

                    <div className="mt-5 flex items-center gap-4">
                      <div
                        className="flex size-16 shrink-0 items-center justify-center rounded-lg border"
                        style={{
                          backgroundColor: "var(--lp-surface)",
                          borderColor: "var(--lp-dark-line)",
                          color: "var(--lp-dark-panel)",
                        }}
                        aria-hidden="true"
                      >
                        <QrCode className="size-10" strokeWidth={1.5} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs" style={{ color: "var(--lp-dark-muted)" }}>
                          {t("dayH.recentLabel")}
                        </div>
                        <div
                          className="mt-0.5 truncate text-lg font-medium"
                          style={{ color: "var(--lp-dark-ink)" }}
                        >
                          {t("dayH.recentName")}
                        </div>
                        <div className="mt-0.5 text-xs" style={{ color: "var(--lp-dark-muted)" }}>
                          {t("dayH.recentMeta")}
                        </div>
                      </div>
                    </div>

                    <div
                      className="mt-5 grid grid-cols-3 gap-2 border-t pt-4 text-center"
                      style={{ borderColor: "var(--lp-dark-line)" }}
                    >
                      <div>
                        <div
                          className="font-mono text-lg font-medium tabular-nums"
                          style={{ color: "var(--lp-dark-ink)" }}
                        >
                          114
                        </div>
                        <div className="text-xs" style={{ color: "var(--lp-dark-muted)" }}>
                          {t("dayH.statCheckedIn")}
                        </div>
                      </div>
                      <div>
                        <div
                          className="font-mono text-lg font-medium tabular-nums"
                          style={{ color: "var(--lp-dark-ink)" }}
                        >
                          12
                        </div>
                        <div className="text-xs" style={{ color: "var(--lp-dark-muted)" }}>
                          {t("dayH.statQueued")}
                        </div>
                      </div>
                      <div>
                        <div
                          className="font-mono text-lg font-medium tabular-nums"
                          style={{ color: "var(--lp-dark-ink)" }}
                        >
                          0
                        </div>
                        <div className="text-xs" style={{ color: "var(--lp-dark-muted)" }}>
                          {t("dayH.statDuplicates")}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id="harga"
          aria-labelledby="harga-judul"
          className="border-t py-20 md:py-28"
          style={{ borderColor: "var(--lp-line-soft)" }}
        >
          <div className="mx-auto max-w-5xl px-5 md:px-10">
            <div className="max-w-xl">
              <div className="font-mono text-xs" style={{ color: "var(--lp-accent-ink)" }}>
                {t("pricing.eyebrow")}
              </div>
              <h2
                id="harga-judul"
                className="lp-display mt-3 text-[2rem] leading-[1.12] font-normal text-balance md:text-[2.75rem]"
                style={{ color: "var(--lp-ink)" }}
              >
                {t("pricing.title")}
              </h2>
              <p className="mt-3 text-[0.9375rem]" style={{ color: "var(--lp-ink-2)" }}>
                {t("pricing.lead")}
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="lp-reveal lp-card flex flex-col p-6 md:p-8">
                <div className="text-sm font-medium" style={{ color: "var(--lp-ink-2)" }}>
                  {t("pricing.free.name")}
                </div>
                <div
                  className="mt-2 font-mono text-4xl font-medium tabular-nums"
                  style={{ color: "var(--lp-ink)" }}
                >
                  {t("pricing.free.price")}
                </div>
                <div className="mt-1 text-xs" style={{ color: "var(--lp-ink-muted)" }}>
                  {t("pricing.free.caption")}
                </div>
                <ul className="mt-6 flex-1 space-y-3 text-sm" style={{ color: "var(--lp-ink)" }}>
                  {freeFeatures.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-1.5 size-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: "var(--lp-ink-muted)" }}
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/daftar"
                  className="lp-btn-secondary mt-8 inline-flex h-11 items-center justify-center text-sm font-medium"
                >
                  {t("pricing.free.cta")}
                </Link>
              </div>

              <div
                className="lp-reveal lp-card flex flex-col p-6 md:p-8"
                style={{
                  borderColor: "var(--lp-ink)",
                  backgroundColor: "var(--lp-surface-raised)",
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium" style={{ color: "var(--lp-ink)" }}>
                    {t("pricing.paid.name")}
                  </span>
                  <span className="text-xs" style={{ color: "var(--lp-ink-muted)" }}>
                    {t("pricing.paid.badge")}
                  </span>
                </div>
                <div
                  className="mt-2 font-mono text-4xl font-medium tabular-nums"
                  style={{ color: "var(--lp-ink)" }}
                >
                  {t("pricing.paid.priceLabel")}
                </div>
                <div className="mt-1 text-xs" style={{ color: "var(--lp-ink-muted)" }}>
                  {t("pricing.paid.caption")}
                </div>
                <ul className="mt-6 flex-1 space-y-3 text-sm" style={{ color: "var(--lp-ink)" }}>
                  {paidFeatures.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-1.5 size-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: "var(--lp-accent)" }}
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/harga"
                  className="lp-btn-primary mt-8 inline-flex h-11 items-center justify-center text-sm font-medium"
                >
                  {t("pricing.paid.cta")}
                </Link>
              </div>
            </div>

            <p className="mt-6 text-xs leading-relaxed" style={{ color: "var(--lp-ink-muted)" }}>
              {interpolate(t("pricing.note"))}
            </p>
          </div>
        </section>

        <FaqList />

        <section id="mulai" className="py-20 md:py-28">
          <div className="mx-auto max-w-5xl px-5 text-center md:px-10">
            <h2
              className="lp-display mx-auto max-w-xl text-[2.2rem] leading-[1.08] font-normal text-balance md:text-[3.25rem]"
              style={{ color: "var(--lp-ink)" }}
            >
              {t("closing.title")}
            </h2>
            <p
              className="mx-auto mt-4 max-w-md text-[0.9375rem] text-pretty"
              style={{ color: "var(--lp-ink-2)" }}
            >
              {t("closing.body")}
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/daftar"
                className="lp-btn-primary inline-flex h-12 items-center px-7 text-[0.9375rem] font-medium"
              >
                {t("closing.primary")}
              </Link>
              <Link
                href="/harga"
                className="lp-btn-secondary inline-flex h-12 items-center px-6 text-[0.9375rem] font-medium"
              >
                {t("closing.secondary")}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="mt-auto border-t py-12" style={{ borderColor: "var(--lp-line-soft)" }}>
        <div className="mx-auto max-w-6xl px-5 md:px-10">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
            <div className="md:col-span-2">
              <div className="flex items-center gap-2.5">
                <BrandMark size={24} />
                <span className="text-sm font-semibold" style={{ color: "var(--lp-ink)" }}>
                  {brand.name}
                </span>
              </div>
              <p
                className="mt-3 max-w-xs text-xs leading-relaxed"
                style={{ color: "var(--lp-ink-muted)" }}
              >
                {t("footer.tagline")}
              </p>
            </div>

            <div>
              <div className="text-xs font-medium" style={{ color: "var(--lp-ink)" }}>
                {t("footer.productHeading")}
              </div>
              <ul className="mt-3 space-y-2 text-xs" style={{ color: "var(--lp-ink-muted)" }}>
                <li>
                  <a href="#simulasi" className="hover:opacity-70">
                    {t("footer.productLinks.simulator")}
                  </a>
                </li>
                <li>
                  <a href="#keuangan" className="hover:opacity-70">
                    {t("footer.productLinks.finance")}
                  </a>
                </li>
                <li>
                  <a href="#undangan" className="hover:opacity-70">
                    {t("footer.productLinks.invitation")}
                  </a>
                </li>
                <li>
                  <Link href="/harga" className="hover:opacity-70">
                    {t("footer.productLinks.pricing")}
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <div className="text-xs font-medium" style={{ color: "var(--lp-ink)" }}>
                {t("footer.infoHeading")}
              </div>
              <nav aria-label={t("footer.legalNav")}>
                <ul className="mt-3 space-y-2 text-xs" style={{ color: "var(--lp-ink-muted)" }}>
                  <li>
                    <Link href="/privasi" className="hover:opacity-70">
                      {t("footer.privacy")}
                    </Link>
                  </li>
                  <li>
                    <Link href="/syarat" className="hover:opacity-70">
                      {t("footer.terms")}
                    </Link>
                  </li>
                  <li>
                    <Link href="/status" className="hover:opacity-70">
                      {t("footer.status")}
                    </Link>
                  </li>
                </ul>
              </nav>
            </div>
          </div>

          <div
            className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t pt-6 text-xs"
            style={{
              borderColor: "var(--lp-line-soft)",
              color: "var(--lp-ink-muted)",
            }}
          >
            <span>© {brand.name}</span>
            <span>{t("footer.note")}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
