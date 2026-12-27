import { taskHref } from "@/features/checklist/links";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, CalendarDays, Circle, MapPin, Pencil, Users, Wallet } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { BotanicalFlourish } from "@/components/botanical-flourish";
import { LateLabel } from "@/components/status-label";
import { requireUser } from "@/features/auth/session";
import { summarizeBudget, upcomingPayments } from "@/features/budget/calc";
import { compactRupiah } from "@/features/budget/category-colors";
import { getBudgetData } from "@/features/budget/queries";
import {
  getDashboardWedding,
  getRsvpSummary,
  listChecklistRows,
} from "@/features/dashboard/queries";
import { focusTasks } from "@/features/dashboard/summary";
import { canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { dateInZone, daysBetween, daysUntil } from "@/lib/dates";
import { formatRupiah } from "@/lib/money";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("dashboard");
  return { title: t("title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function formatCompactMoney(amount: number): string {
  if (amount === 0) return "Rp0";
  if (amount >= 1_000_000) return `Rp${compactRupiah(amount)}`;
  return formatRupiah(amount);
}

export default async function DashboardPage({ params }: PageProps<"/app/w/[weddingId]/dasbor">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/dasbor`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const showPlanning = canView(context, "planning");
  const showBudget = canView(context, "budget");
  const showGuests = canView(context, "guests");
  const [wedding, checklist, budget, rsvpSummary, t, format] = await Promise.all([
    getDashboardWedding(weddingId),
    showPlanning ? listChecklistRows(weddingId) : Promise.resolve(null),
    showBudget ? getBudgetData(weddingId) : null,
    showGuests ? getRsvpSummary(weddingId) : Promise.resolve(null),
    getTranslations("dashboard"),
    getFormatter(),
  ]);
  if (!wedding) notFound();

  const now = new Date();
  const today = dateInZone(now, wedding.timezone);
  const formatDate = (date: string) =>
    format.dateTime(new Date(`${date}T00:00:00Z`), { dateStyle: "long", timeZone: "UTC" });
  const formatShort = (date: string) =>
    format.dateTime(new Date(`${date}T00:00:00Z`), {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });

  const daysLeft = wedding.dateStart ? daysUntil(wedding.dateStart, now, wedding.timezone) : null;
  const focus = checklist ? focusTasks(checklist, today, Boolean(wedding.dateStart)) : null;
  const totals = budget ? summarizeBudget(budget).totals : null;
  const due = budget ? upcomingPayments(budget.payments, today) : [];
  const paymentLabels = new Map(budget?.payments.map((payment) => [payment.id, payment.label]));
  const nextPayment = due[0];
  const base = `/app/w/${weddingId}`;

  const rsvpPercent =
    rsvpSummary && rsvpSummary.totalGuests > 0
      ? Math.min(100, Math.round((rsvpSummary.attendingGuests * 100) / rsvpSummary.totalGuests))
      : 0;
  const ringCircumference = 2 * Math.PI * 38;
  const ringOffset = ringCircumference * (1 - rsvpPercent / 100);

  return (
    <div className="flex flex-col gap-7">
      {/* Banner hero pasangan lebar penuh (D-042) */}
      <section className="relative overflow-hidden rounded-3xl bg-nav text-nav-text shadow-card">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <Image
            src="/images/landing/hero-pasangan.webp"
            alt=""
            fill
            preload={true}
            unoptimized
            sizes="(max-width: 1152px) 100vw, 1152px"
            className="object-cover object-[70%_24%]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-nav/92 via-nav/72 to-nav/20" />
        </div>

        <div className="relative flex min-h-52 flex-col justify-between gap-6 p-6 md:min-h-60 md:p-9">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col items-start gap-2.5">
              {daysLeft !== null ? (
                <span className="inline-flex items-center rounded-full bg-lime px-3 py-1 font-mono text-xs font-semibold text-foreground">
                  {daysLeft < 0
                    ? t("bento.daysPast")
                    : daysLeft === 0
                      ? t("bento.daysToday")
                      : `H-${daysLeft}`}
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-plum-surface px-3 py-1 text-xs font-medium text-nav-text">
                  {t("countdown.unset")}
                </span>
              )}
              <h1 className="font-heading text-4xl leading-[1.04] font-normal tracking-[-0.02em] text-white md:text-6xl">
                {context.displayName}
              </h1>
            </div>

            <Link
              href={`${base}/pengaturan`}
              aria-label="Ubah info pernikahan"
              className="flex size-10 shrink-0 items-center justify-center rounded-full border border-nav-text/40 bg-nav/60 text-nav-text backdrop-blur-xs transition-colors outline-none hover:bg-plum-surface focus-visible:ring-2 focus-visible:ring-lime"
            >
              <Pencil aria-hidden="true" className="size-4" strokeWidth={1.6} />
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-nav-text">
            {wedding.dateStart ? (
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays aria-hidden="true" className="size-4 text-lime" strokeWidth={1.6} />
                {formatDate(wedding.dateStart)}
                {wedding.dateIsFinal ? null : ` (${t("countdown.estimate")})`}
              </span>
            ) : null}
            {wedding.city ? (
              <span className="inline-flex items-center gap-1.5">
                <MapPin aria-hidden="true" className="size-4 text-lime" strokeWidth={1.6} />
                {wedding.city}
              </span>
            ) : null}
            {context.status === "archived" ? (
              <span className="rounded-full bg-plum-surface px-2.5 py-0.5 text-xs">
                {t("archived")}
              </span>
            ) : null}
          </div>
        </div>
      </section>

      {/* Grid utama 2 kolom */}
      <div className="grid items-start gap-7 lg:grid-cols-[1.35fr_1fr]">
        {/* Kolom kiri: Anggaran & Fokus minggu ini */}
        <div className="flex flex-col gap-7">
          {showBudget && totals ? (
            <section className="flex flex-col gap-5 border-b border-border pb-7">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
                  Anggaran
                </h2>
                <Link
                  href={`${base}/anggaran`}
                  className="inline-flex items-center gap-1 text-sm font-medium text-brand-text hover:underline"
                >
                  Lihat rincian
                  <ArrowUpRight aria-hidden="true" className="size-4" strokeWidth={1.6} />
                </Link>
              </div>

              <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-0">
                <div className="sm:pr-5">
                  <dt className="text-xs font-medium text-muted-foreground">Estimasi</dt>
                  <dd className="mt-1 text-2xl font-bold tracking-[-0.02em] tabular-nums md:text-[1.75rem]">
                    {totals.totalBudget > 0
                      ? formatCompactMoney(totals.totalBudget)
                      : "Belum diatur"}
                  </dd>
                </div>
                <div className="sm:border-l sm:border-border sm:px-5">
                  <dt className="text-xs font-medium text-muted-foreground">Komitmen</dt>
                  <dd className="mt-1 text-2xl font-bold tracking-[-0.02em] tabular-nums md:text-[1.75rem]">
                    {formatCompactMoney(totals.committed)}
                  </dd>
                </div>
                <div className="sm:border-l sm:border-border sm:pl-5">
                  <dt className="text-xs font-medium text-muted-foreground">Terbayar</dt>
                  <dd className="mt-1 text-2xl font-bold tracking-[-0.02em] tabular-nums md:text-[1.75rem]">
                    {formatCompactMoney(totals.realized)}
                  </dd>
                </div>
              </dl>

              {totals.over ? (
                <p role="alert">
                  <LateLabel>{t("budget.over", { amount: formatRupiah(totals.overBy) })}</LateLabel>
                </p>
              ) : null}
              {totals.planOverBy > 0 ? (
                <p role="alert">
                  <LateLabel>
                    {t("budget.planOver", { amount: formatRupiah(totals.planOverBy) })}
                  </LateLabel>
                </p>
              ) : null}
            </section>
          ) : null}

          {focus ? (
            <section className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
                  {t("bento.focusLabel")}
                </h2>
                <Link
                  href={`${base}/checklist`}
                  className="inline-flex items-center gap-1 text-sm font-medium text-brand-text hover:underline"
                >
                  Lihat agenda
                  <ArrowUpRight aria-hidden="true" className="size-4" strokeWidth={1.6} />
                </Link>
              </div>
              {focus.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-border bg-card/60 px-5 py-6 text-sm text-muted-foreground">
                  {t("focus.empty")}
                </p>
              ) : (
                <ul className="divide-y divide-border border-t border-border">
                  {focus.map((item) => {
                    const isToday = item.dueDate !== null && item.dueDate === today;
                    return (
                      <li key={item.id}>
                        <Link
                          href={taskHref(weddingId, item.id)}
                          className="flex min-h-14 items-center justify-between gap-3 py-3 outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <span className="flex min-w-0 items-center gap-3">
                            <Circle
                              aria-hidden="true"
                              className="size-5 shrink-0 text-input"
                              strokeWidth={1.5}
                            />
                            <span className="min-w-0 truncate text-sm font-medium text-foreground">
                              {item.title}
                            </span>
                          </span>
                          {item.dueDate === null ? null : item.overdue ? (
                            <LateLabel>
                              {t("lateDays", { days: daysBetween(item.dueDate, today) })}
                            </LateLabel>
                          ) : isToday ? (
                            <span className="shrink-0 rounded-full bg-lime px-3 py-1 text-xs font-semibold text-foreground">
                              Hari ini
                            </span>
                          ) : (
                            <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                              {formatShort(item.dueDate)}
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ) : null}
        </div>

        {/* Kolom kanan: Pembayaran terdekat (plum botani) & RSVP (lime donut) */}
        <div className="flex flex-col gap-5">
          {showBudget ? (
            <section className="relative overflow-hidden rounded-3xl bg-nav p-6 text-nav-text shadow-card">
              <BotanicalFlourish className="absolute -right-6 -bottom-5 h-44 w-56 text-nav-label/70" />
              <div className="relative flex flex-col gap-5">
                <div className="flex items-start justify-between gap-3">
                  <span className="inline-flex items-center gap-2 text-sm text-nav-label">
                    <Wallet aria-hidden="true" className="size-4" strokeWidth={1.6} />
                    {t("bento.paymentsLabel")}
                  </span>
                  <Link
                    href={`${base}/anggaran/pembayaran`}
                    aria-label="Lihat semua pembayaran"
                    className="flex size-9 shrink-0 items-center justify-center rounded-full border border-nav-text/30 text-nav-text transition-colors outline-none hover:bg-plum-surface focus-visible:ring-2 focus-visible:ring-lime"
                  >
                    <ArrowUpRight aria-hidden="true" className="size-4" strokeWidth={1.6} />
                  </Link>
                </div>

                {nextPayment ? (
                  <div className="flex flex-col gap-1.5">
                    <p className="text-4xl leading-none font-bold tracking-[-0.02em] text-white tabular-nums md:text-[2.65rem]">
                      {formatCompactMoney(nextPayment.amount)}
                    </p>
                    <p className="text-sm text-nav-text">{paymentLabels.get(nextPayment.id)}</p>
                    <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-lime">
                      <CalendarDays aria-hidden="true" className="size-4" strokeWidth={1.6} />
                      {nextPayment.dueDate
                        ? nextPayment.overdue
                          ? t("bento.paymentsLate", {
                              days: daysBetween(nextPayment.dueDate, today),
                            })
                          : t("bento.paymentsDue", { date: formatShort(nextPayment.dueDate) })
                        : t("payments.noDue")}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-nav-label">{t("bento.paymentsEmpty")}</p>
                )}
              </div>
            </section>
          ) : null}

          {showGuests && rsvpSummary ? (
            <Link
              href={`${base}/tamu`}
              className="group flex items-center justify-between gap-4 rounded-3xl bg-lime p-6 text-foreground shadow-card transition-opacity outline-none hover:opacity-95 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex flex-col gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
                  <Users aria-hidden="true" className="size-4" strokeWidth={1.7} />
                  {t("bento.rsvpLabel")}
                </span>
                {rsvpSummary.totalGuests === 0 ? (
                  <p className="text-sm font-semibold">{t("bento.rsvpEmpty")}</p>
                ) : (
                  <>
                    <p className="flex items-baseline gap-1.5 leading-none tabular-nums">
                      <span className="text-4xl font-bold tracking-[-0.03em] md:text-5xl">
                        {rsvpSummary.attendingGuests}
                      </span>
                      <span className="text-xl font-medium text-foreground/70">
                        / {rsvpSummary.totalGuests}
                      </span>
                    </p>
                    <p className="text-sm font-medium text-foreground/85 tabular-nums">
                      {rsvpSummary.attendingPax} {t("bento.rsvpAttending")}
                    </p>
                  </>
                )}
              </div>

              <div className="relative flex size-24 shrink-0 items-center justify-center">
                <svg viewBox="0 0 96 96" className="size-24 -rotate-90" aria-hidden="true">
                  <circle
                    cx="48"
                    cy="48"
                    r="38"
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity="0.16"
                    strokeWidth="10"
                  />
                  <circle
                    cx="48"
                    cy="48"
                    r="38"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <span className="absolute font-mono text-lg font-bold tabular-nums">
                  {rsvpPercent}%
                </span>
              </div>
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
