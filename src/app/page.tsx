import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, QrCode } from "lucide-react";
import { getMessages, getTranslations } from "next-intl/server";
import type { CSSProperties } from "react";
import { BotanicalFlourish } from "@/components/botanical-flourish";
import { brand } from "@/config/brand";
import { ConnectedSimulator } from "@/features/landing/connected-simulator";
import { DateHook } from "@/features/landing/date-hook";
import {
  EditorialFooter,
  EditorialHeader,
  instrumentSerif,
} from "@/features/landing/editorial-shell";
import { FaqList } from "@/features/landing/faq-list";
import { ScrollMotion } from "@/features/landing/scroll-motion";
import { TemplateShowcase } from "@/features/landing/template-showcase";
import { WorkspacePreview } from "@/features/landing/workspace-preview";
import { formatRupiah } from "@/lib/money";
import { cn } from "@/lib/utils";

type StepItem = { num: string; title: string; body: string };
type FinanceRow = { title: string; meta: string; status: string; tone: "warn" | "late" | "ok" };
type ComparisonRow = { topic: string; old: string; next: string };

const FINANCE_AMOUNTS = [32_000_000, 12_500_000, 4_000_000] as const;

const FINANCE_TONE_STYLE: Record<FinanceRow["tone"], { bg: string; fg: string }> = {
  warn: { bg: "var(--lp-warn-bg)", fg: "var(--lp-warn)" },
  late: { bg: "var(--lp-late-bg)", fg: "var(--lp-late)" },
  ok: { bg: "var(--lp-ok-bg)", fg: "var(--lp-ok)" },
};

const enterDelay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

export default async function HomePage() {
  const [t, messages] = await Promise.all([getTranslations("home"), getMessages()]);
  const interpolate = (text: string) => text.replaceAll("{brand}", brand.name);

  const steps = t.raw("steps.items") as StepItem[];
  const financeRows = t.raw("finance.rows") as FinanceRow[];
  const financeBullets = t.raw("finance.bullets") as string[];
  const comparisonRows = t.raw("comparison.rows") as ComparisonRow[];
  const freeFeatures = t.raw("pricing.free.features") as string[];
  const paidFeatures = t.raw("pricing.paid.features") as string[];
  const simulatorCopy = messages.home.simulator;
  const invitationCopy = messages.home.invitation;
  const dateHookCopy = messages.home.dateHook;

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
      <EditorialHeader isHome showProgress />

      <main>
        <section
          className="relative overflow-hidden border-b"
          style={{
            borderColor: "var(--lp-line-soft)",
            backgroundColor: "var(--lp-dark-panel)",
          }}
        >
          <div
            className="relative h-[16.5rem] w-full overflow-hidden sm:h-[18.5rem] md:pointer-events-none md:absolute md:inset-0 md:h-auto"
            aria-hidden="true"
          >
            <div className="lp-hero-parallax absolute inset-0">
              <Image
                src="/images/landing/hero-pasangan.webp"
                alt=""
                fill
                preload={true}
                unoptimized
                sizes="100vw"
                className="object-cover object-[95%_18%] md:object-[68%_24%]"
              />
            </div>
            <div
              className="hidden md:absolute md:inset-0 md:block"
              style={{ background: "var(--lp-hero-fade)" }}
            />
            <div
              className="absolute inset-x-0 bottom-0 h-24 md:hidden"
              style={{
                background: "linear-gradient(180deg, transparent 0%, var(--lp-dark-panel) 100%)",
              }}
            />
            <div
              className="hidden md:absolute md:inset-x-0 md:bottom-0 md:block md:h-32"
              style={{ background: "var(--lp-hero-bottom)" }}
            />
          </div>

          <div className="relative mx-auto flex max-w-6xl flex-col justify-between gap-8 px-5 pt-2 pb-12 sm:pt-4 md:min-h-[38rem] md:flex-row md:items-end md:gap-10 md:px-10 md:py-20">
            <div className="lp-hero-copy-parallax max-w-[34rem]">
              <h1
                className="lp-enter lp-display text-[2.9rem] leading-[0.98] font-normal text-balance sm:text-[4rem] md:text-[5rem]"
                style={{ ...enterDelay(0), color: "var(--lp-dark-ink)" }}
              >
                {t("headlineLine1")}
                <br />
                <em className="italic" style={{ color: "var(--lp-lime)" }}>
                  {t("headlineLine2")}
                </em>
              </h1>
              <p
                className="lp-enter mt-4 max-w-[30rem] text-[0.9375rem] leading-relaxed text-pretty md:mt-5 md:text-[1.125rem]"
                style={{ ...enterDelay(60), color: "var(--lp-dark-ink)" }}
              >
                {t("lead")}
              </p>
              <div
                className="lp-enter mt-6 flex flex-wrap items-center gap-3 md:mt-8 md:gap-4"
                style={enterDelay(120)}
              >
                <Link
                  href="/daftar"
                  className="inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold whitespace-nowrap transition-opacity hover:opacity-90 sm:h-12 sm:px-6 sm:text-[0.9375rem]"
                  style={{
                    backgroundColor: "var(--lp-lime)",
                    color: "var(--lp-lime-ink)",
                  }}
                >
                  {t("signUp")}
                  <ArrowRight className="size-4" strokeWidth={1.8} aria-hidden="true" />
                </Link>
                <a
                  href="#simulasi"
                  className="inline-flex h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-opacity hover:opacity-80 sm:h-12 sm:px-5 sm:text-[0.9375rem]"
                  style={{
                    color: "var(--lp-dark-ink)",
                    borderColor: "rgb(252 248 242 / 0.3)",
                  }}
                >
                  {t("seeSimulator")}
                </a>
              </div>
              <p
                className="lp-enter mt-4 text-xs"
                style={{ ...enterDelay(160), color: "var(--lp-dark-muted)" }}
              >
                {t("heroReassurance")}
              </p>
            </div>

            <div
              className="lp-enter w-full max-w-[26rem] rounded-3xl p-5 shadow-card md:mb-1"
              style={{
                ...enterDelay(180),
                backgroundColor: "var(--lp-bg)",
                color: "var(--lp-ink)",
              }}
            >
              <div
                className="flex items-center justify-between gap-3 border-b pb-3.5"
                style={{ borderColor: "var(--lp-line)" }}
              >
                <div>
                  <span
                    className="block font-mono text-[10px] tracking-wide uppercase"
                    style={{ color: "var(--lp-ink-muted)" }}
                  >
                    Contoh tampilan
                  </span>
                  <span className="lp-display text-2xl leading-tight">Nadia &amp; Raka</span>
                </div>
                <span
                  className="rounded-full px-3 py-1 font-mono text-xs font-semibold"
                  style={{
                    backgroundColor: "var(--lp-lime)",
                    color: "var(--lp-lime-ink)",
                  }}
                >
                  H-84
                </span>
              </div>
              <dl className="mt-3.5 grid grid-cols-3 gap-2.5 sm:gap-3">
                <div>
                  <dt className="text-[11px]" style={{ color: "var(--lp-ink-muted)" }}>
                    Anggaran
                  </dt>
                  <dd className="mt-0.5 text-sm font-bold whitespace-nowrap tabular-nums sm:text-base">
                    Rp240 jt
                  </dd>
                </div>
                <div className="border-l pl-2.5 sm:pl-3" style={{ borderColor: "var(--lp-line)" }}>
                  <dt className="text-[11px]" style={{ color: "var(--lp-ink-muted)" }}>
                    Komitmen
                  </dt>
                  <dd className="mt-0.5 text-sm font-bold whitespace-nowrap tabular-nums sm:text-base">
                    Rp220,5 jt
                  </dd>
                </div>
                <div className="border-l pl-2.5 sm:pl-3" style={{ borderColor: "var(--lp-line)" }}>
                  <dt className="text-[11px]" style={{ color: "var(--lp-ink-muted)" }}>
                    Sisa aman
                  </dt>
                  <dd className="mt-0.5 text-sm font-bold whitespace-nowrap tabular-nums sm:text-base">
                    Rp19,5 jt
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        <section
          className="border-b pt-8 pb-0"
          style={{
            borderColor: "var(--lp-line-soft)",
            backgroundColor: "var(--lp-bg-alt)",
          }}
        >
          <div className="mx-auto max-w-6xl px-5 md:px-10">
            <WorkspacePreview />
          </div>
        </section>

        <section
          aria-label={t("trustLabel")}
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
              <div key={label} className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="size-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: "var(--lp-ink)" }}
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

            <ol className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-4">
              {steps.map((step, index) => (
                <li key={step.num} className="lp-reveal lp-card rounded-3xl p-6">
                  <span
                    className="inline-flex size-8 items-center justify-center rounded-full font-mono text-xs font-semibold tabular-nums"
                    style={
                      index === 0
                        ? { backgroundColor: "var(--lp-lime)", color: "var(--lp-lime-ink)" }
                        : { backgroundColor: "var(--lp-bg-alt)", color: "var(--lp-ink)" }
                    }
                  >
                    {step.num}
                  </span>
                  <h3
                    className="lp-display mt-4 text-2xl leading-tight font-normal"
                    style={{ color: "var(--lp-ink)" }}
                  >
                    {step.title}
                  </h3>
                  <p
                    className="mt-2.5 text-sm leading-relaxed text-pretty"
                    style={{ color: "var(--lp-ink-2)" }}
                  >
                    {interpolate(step.body)}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section
          id="perbandingan"
          aria-labelledby="perbandingan-judul"
          className="border-b py-16 md:py-24"
          style={{ borderColor: "var(--lp-line-soft)" }}
        >
          <div className="mx-auto max-w-5xl px-5 md:px-10">
            <div className="max-w-xl">
              <div className="font-mono text-xs" style={{ color: "var(--lp-accent-ink)" }}>
                {t("comparison.eyebrow")}
              </div>
              <h2
                id="perbandingan-judul"
                className="lp-display mt-3 text-[2rem] leading-[1.12] font-normal text-balance md:text-[2.5rem]"
                style={{ color: "var(--lp-ink)" }}
              >
                {t("comparison.title")}
              </h2>
            </div>

            <div className="lp-reveal lp-panel mt-10 overflow-hidden rounded-3xl">
              <div
                className="hidden grid-cols-12 px-6 py-4 text-xs font-medium md:grid"
                style={{
                  backgroundColor: "var(--lp-dark-panel)",
                  color: "var(--lp-dark-muted)",
                }}
              >
                <span className="col-span-3">{t("comparison.colTopic")}</span>
                <span className="col-span-4">{t("comparison.colOld")}</span>
                <span className="col-span-5 font-semibold" style={{ color: "var(--lp-lime)" }}>
                  {interpolate(t("comparison.colProduct"))}
                </span>
              </div>

              <div>
                {comparisonRows.map((row, index) => (
                  <div
                    key={row.topic}
                    className="grid grid-cols-1 gap-2 px-5 py-4 text-sm md:grid-cols-12 md:items-baseline md:gap-4 md:px-6 md:py-5"
                    style={index > 0 ? { borderTop: "1px solid var(--lp-line-soft)" } : undefined}
                  >
                    <div className="font-medium md:col-span-3" style={{ color: "var(--lp-ink)" }}>
                      {row.topic}
                    </div>
                    <div
                      className="text-xs leading-relaxed md:col-span-4 md:text-sm"
                      style={{ color: "var(--lp-ink-muted)" }}
                    >
                      <span className="font-medium md:hidden">{t("comparison.colOld")}: </span>
                      {row.old}
                    </div>
                    <div
                      className="flex items-start gap-2.5 leading-relaxed md:col-span-5"
                      style={{ color: "var(--lp-ink)" }}
                    >
                      <span
                        className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full"
                        style={{ backgroundColor: "var(--lp-ok-bg)", color: "var(--lp-ok)" }}
                        aria-hidden="true"
                      >
                        <Check className="size-3.5" strokeWidth={2.2} />
                      </span>
                      <span>{row.next}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="keuangan" aria-labelledby="keuangan-judul" className="py-20 md:py-28">
          <div className="mx-auto max-w-6xl px-5 md:px-10">
            <div className="grid grid-cols-1 items-center gap-12 md:grid-cols-12">
              <div className="lp-reveal-left md:col-span-6">
                <div className="lp-panel overflow-hidden rounded-3xl">
                  <div
                    className="relative flex items-center justify-between gap-3 overflow-hidden px-5 py-5"
                    style={{
                      backgroundColor: "var(--lp-dark-panel)",
                      color: "var(--lp-dark-ink)",
                    }}
                  >
                    <BotanicalFlourish className="absolute -right-6 -bottom-10 w-36 opacity-75" />
                    <span className="relative lp-display text-xl font-normal">
                      {t("finance.cardTitle")}
                    </span>
                    <span
                      className="relative rounded-full px-3 py-1 font-mono text-xs font-semibold tabular-nums"
                      style={{
                        backgroundColor: "var(--lp-lime)",
                        color: "var(--lp-lime-ink)",
                      }}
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
                          <span
                            className="mt-1 inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium"
                            style={{
                              backgroundColor: FINANCE_TONE_STYLE[row.tone].bg,
                              color: FINANCE_TONE_STYLE[row.tone].fg,
                            }}
                          >
                            {row.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div
                    className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-4 text-xs"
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
                      <span
                        className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full"
                        style={{ backgroundColor: "var(--lp-ok-bg)", color: "var(--lp-ok)" }}
                        aria-hidden="true"
                      >
                        <Check className="size-3.5" strokeWidth={2.2} />
                      </span>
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
              className="lp-reveal-scale relative overflow-hidden rounded-3xl p-6 md:p-12"
              style={{
                backgroundColor: "var(--lp-dark-panel)",
                color: "var(--lp-dark-ink)",
                boxShadow: "var(--lp-shadow-frame)",
              }}
            >
              <BotanicalFlourish className="absolute -right-8 -bottom-10 w-64 opacity-70" />
              <div className="relative grid grid-cols-1 items-center gap-10 md:grid-cols-12">
                <div className="md:col-span-6">
                  <div className="font-mono text-xs" style={{ color: "var(--lp-lime)" }}>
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
                    className="mx-auto max-w-md overflow-hidden rounded-3xl border p-5 md:p-6"
                    style={{
                      backgroundColor: "var(--lp-dark-surface)",
                      borderColor: "var(--lp-dark-line)",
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
                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono"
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

                    <div className="mt-4">
                      <div
                        className="flex items-baseline justify-between text-xs"
                        style={{ color: "var(--lp-dark-muted)" }}
                      >
                        <span>{t("dayH.statCheckedIn")}</span>
                        <span
                          className="font-mono font-medium tabular-nums"
                          style={{ color: "var(--lp-dark-ink)" }}
                        >
                          114 / 230
                        </span>
                      </div>
                      <div
                        className="mt-2 h-2 w-full overflow-hidden rounded-full"
                        style={{ backgroundColor: "var(--lp-dark-panel)" }}
                        aria-hidden="true"
                      >
                        <div
                          className="h-full w-1/2 rounded-full"
                          style={{ backgroundColor: "var(--lp-lime)" }}
                        />
                      </div>
                    </div>

                    <div className="mt-5 flex items-center gap-4">
                      <div
                        className="relative flex size-20 shrink-0 items-center justify-center rounded-2xl"
                        style={{
                          backgroundColor: "var(--lp-surface)",
                          color: "var(--lp-dark-panel)",
                        }}
                        aria-hidden="true"
                      >
                        <span
                          className="absolute top-1.5 left-1.5 size-3 rounded-tl-md border-t-2 border-l-2"
                          style={{ borderColor: "var(--lp-lime)" }}
                        />
                        <span
                          className="absolute top-1.5 right-1.5 size-3 rounded-tr-md border-t-2 border-r-2"
                          style={{ borderColor: "var(--lp-lime)" }}
                        />
                        <span
                          className="absolute bottom-1.5 left-1.5 size-3 rounded-bl-md border-b-2 border-l-2"
                          style={{ borderColor: "var(--lp-lime)" }}
                        />
                        <span
                          className="absolute right-1.5 bottom-1.5 size-3 rounded-br-md border-r-2 border-b-2"
                          style={{ borderColor: "var(--lp-lime)" }}
                        />
                        <QrCode className="size-10" strokeWidth={1.6} />
                      </div>

                      <div
                        className="min-w-0 flex-1 rounded-2xl p-3.5"
                        style={{
                          backgroundColor: "var(--lp-ok-bg)",
                          color: "var(--lp-ok)",
                        }}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-medium">
                          <span
                            className="flex size-4 shrink-0 items-center justify-center rounded-full"
                            style={{ backgroundColor: "var(--lp-ok)", color: "var(--lp-surface)" }}
                            aria-hidden="true"
                          >
                            <Check className="size-2.5" strokeWidth={2.8} />
                          </span>
                          <span className="truncate">{t("dayH.recentLabel")}</span>
                        </div>
                        <div className="mt-1 truncate text-base font-semibold">
                          {t("dayH.recentName")}
                        </div>
                        <div className="mt-0.5 text-xs opacity-90">{t("dayH.recentMeta")}</div>
                      </div>
                    </div>

                    <div
                      className="mt-5 grid grid-cols-3 gap-2 border-t pt-4 text-center"
                      style={{ borderColor: "var(--lp-dark-line)" }}
                    >
                      <div>
                        <div
                          className="font-mono text-lg font-medium tabular-nums"
                          style={{ color: "var(--lp-lime)" }}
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
              <div className="lp-reveal lp-card flex flex-col rounded-3xl p-7 md:p-8">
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
                className="lp-reveal relative flex flex-col overflow-hidden rounded-3xl p-7 md:p-8"
                style={{
                  backgroundColor: "var(--lp-dark-panel)",
                  color: "var(--lp-dark-ink)",
                  boxShadow: "var(--lp-shadow-frame)",
                }}
              >
                <BotanicalFlourish className="absolute -right-8 -bottom-8 w-52 opacity-80" />
                <div className="relative flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium" style={{ color: "var(--lp-dark-ink)" }}>
                    {t("pricing.paid.name")}
                  </span>
                  <span
                    className="rounded-full px-3 py-1 text-xs font-semibold"
                    style={{
                      backgroundColor: "var(--lp-lime)",
                      color: "var(--lp-lime-ink)",
                    }}
                  >
                    {t("pricing.paid.badge")}
                  </span>
                </div>
                <div
                  className="relative mt-2 font-mono text-4xl font-medium tabular-nums"
                  style={{ color: "var(--lp-dark-ink)" }}
                >
                  {t("pricing.paid.priceLabel")}
                </div>
                <div className="relative mt-1 text-xs" style={{ color: "var(--lp-dark-muted)" }}>
                  {t("pricing.paid.caption")}
                </div>
                <ul
                  className="relative mt-6 flex-1 space-y-3 text-sm"
                  style={{ color: "var(--lp-dark-ink)" }}
                >
                  {paidFeatures.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-1.5 size-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: "var(--lp-lime)" }}
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/harga"
                  className="lp-btn-lime relative mt-8 inline-flex h-11 items-center justify-center text-sm font-semibold"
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
            <DateHook copy={dateHookCopy} />
          </div>
        </section>
      </main>

      <EditorialFooter isHome />
    </div>
  );
}
