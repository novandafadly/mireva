import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { CardTitleLink } from "@/components/card-title-link";
import { HTag } from "@/components/h-tag";
import { ProgressBar } from "@/components/progress-bar";
import { LateLabel } from "@/components/status-label";
import { Card } from "@/components/ui/card";
import { requireUser } from "@/features/auth/session";
import { summarizeBudget, upcomingPayments } from "@/features/budget/calc";
import { getBudgetData } from "@/features/budget/queries";
import {
  getDashboardWedding,
  getRsvpSummary,
  listChecklistRows,
} from "@/features/dashboard/queries";
import { checklistProgress, focusThisWeek } from "@/features/dashboard/summary";
import { CountdownCard } from "@/features/dashboard/countdown-card";
import { countdownTimeline } from "@/features/dashboard/timeline";
import { canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { dateInZone, daysBetween, daysUntil } from "@/lib/dates";
import { formatRupiah } from "@/lib/money";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("dashboard");
  return { title: t("title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
      month: "long",
      timeZone: "UTC",
    });
  /** Tenggat di kanan baris: terlambat (ikon + hari), atau tanggal dengan tag H-n. */
  const dueMeta = (date: string, overdue: boolean) =>
    overdue ? (
      <LateLabel>{t("lateDays", { days: daysBetween(date, today) })}</LateLabel>
    ) : (
      <span className="inline-flex items-center gap-2 whitespace-nowrap">
        {formatShort(date)}
        {wedding.dateStart ? (
          <HTag
            days={daysBetween(date, wedding.dateStart)}
            title={t("hTag", { days: daysBetween(date, wedding.dateStart) })}
          />
        ) : null}
      </span>
    );

  const daysLeft = wedding.dateStart ? daysUntil(wedding.dateStart, now, wedding.timezone) : null;
  const progress = checklist ? checklistProgress(checklist) : null;
  const focus = checklist ? focusThisWeek(checklist, today) : null;
  const totals = budget ? summarizeBudget(budget).totals : null;
  const due = budget ? upcomingPayments(budget.payments, today) : [];
  const paymentLabels = new Map(budget?.payments.map((payment) => [payment.id, payment.label]));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl leading-tight font-extrabold">{t("title")}</h1>
          <p className="mt-1 text-muted-foreground">{context.displayName}</p>
          {context.status === "archived" ? (
            <p className="mt-1 text-muted-foreground">{t("archived")}</p>
          ) : null}
        </div>
        {daysLeft !== null && wedding.dateStart ? (
          <CountdownCard
            className="w-full md:w-110"
            days={daysLeft}
            dateLabel={formatDate(wedding.dateStart)}
            note={wedding.dateIsFinal ? undefined : t("countdown.estimate")}
            timeline={countdownTimeline(wedding.dateStart, today)}
          />
        ) : (
          <p className="text-muted-foreground">{t("countdown.unset")}</p>
        )}
      </header>

      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[7_1_30rem] flex-col gap-5">
          {focus ? (
            <Card className="px-4 md:px-6">
              <h2 className="font-heading text-lg leading-snug font-extrabold">
                {t("focus.label")}
              </h2>
              {focus.length === 0 ? (
                <p className="text-muted-foreground">{t("focus.empty")}</p>
              ) : (
                <ul>
                  {focus.map((item, index) => (
                    <li
                      key={item.id}
                      className={`flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 ${
                        index > 0 ? "border-t border-line-2" : ""
                      }`}
                    >
                      <span className="min-w-0 flex-1 font-semibold text-pretty">{item.title}</span>
                      {dueMeta(item.dueDate, item.overdue)}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ) : null}

          {totals ? (
            <Card className="px-4 md:px-6">
              <CardTitleLink
                href={`/app/w/${weddingId}/anggaran/pembayaran`}
                label={t("payments.open")}
              >
                {t("payments.label")}
              </CardTitleLink>
              {due.length === 0 ? (
                <p className="text-muted-foreground">{t("payments.empty")}</p>
              ) : (
                <ul>
                  {due.map((payment, index) => (
                    <li
                      key={payment.id}
                      className={`flex min-h-16 flex-col gap-0.5 py-3 ${
                        index > 0 ? "border-t border-line-2" : ""
                      }`}
                    >
                      <span className="flex justify-between gap-3 font-semibold">
                        <span>{paymentLabels.get(payment.id)}</span>
                        <span className="whitespace-nowrap tabular-nums">
                          {formatRupiah(payment.amount)}
                        </span>
                      </span>
                      <span className="text-muted-foreground">
                        {payment.dueDate
                          ? dueMeta(payment.dueDate, payment.overdue)
                          : t("payments.noDue")}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-[4_1_18rem] flex-col gap-5">
          {progress ? (
            <Card className="px-4 md:px-6">
              <CardTitleLink href={`/app/w/${weddingId}/checklist`} label={t("checklist.open")}>
                {t("checklist.label")}
              </CardTitleLink>
              {progress.total === 0 ? (
                <p>{t("checklist.empty")}</p>
              ) : (
                <>
                  <p className="flex items-baseline gap-2">
                    <span className="font-heading text-[2.5rem] leading-none font-extrabold">
                      {progress.done}
                    </span>
                    <span className="text-muted-foreground">
                      {t("checklist.ofTotal", { total: progress.total })}
                    </span>
                  </p>
                  <ProgressBar
                    percent={progress.percent}
                    label={t("checklist.value", { done: progress.done, total: progress.total })}
                  />
                  <p className="text-muted-foreground">
                    {t("checklist.remaining", { count: progress.total - progress.done })}
                  </p>
                </>
              )}
            </Card>
          ) : null}

          {totals ? (
            <Card className="px-4 md:px-6">
              <CardTitleLink href={`/app/w/${weddingId}/anggaran`} label={t("budget.open")}>
                {t("budget.label")}
              </CardTitleLink>
              {totals.totalBudget === 0 && totals.estimate === 0 && totals.committed === 0 ? (
                <p>{t("budget.unset")}</p>
              ) : (
                <dl className="flex flex-col gap-3">
                  {[
                    ...(totals.totalBudget > 0
                      ? [{ label: t("budget.total"), value: totals.totalBudget }]
                      : []),
                    { label: t("budget.allocated"), value: totals.estimate },
                    { label: t("budget.committed"), value: totals.committed },
                    { label: t("budget.realized"), value: totals.realized },
                    ...(totals.totalBudget > 0 && !totals.over
                      ? [
                          {
                            label: t("budget.remaining"),
                            value: totals.totalBudget - totals.committed,
                          },
                        ]
                      : []),
                  ].map((stat) => (
                    <div key={stat.label} className="flex items-baseline justify-between gap-3">
                      <dt className="text-muted-foreground">{stat.label}</dt>
                      <dd className="font-semibold tabular-nums">{formatRupiah(stat.value)}</dd>
                    </div>
                  ))}
                </dl>
              )}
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
            </Card>
          ) : null}

          {rsvpSummary ? (
            <Card className="px-4 md:px-6">
              <CardTitleLink href={`/app/w/${weddingId}/tamu`} label={t("rsvp.open")}>
                {t("rsvp.label")}
              </CardTitleLink>
              {rsvpSummary.totalGuests === 0 ? (
                <p className="text-muted-foreground">{t("rsvp.empty")}</p>
              ) : (
                <dl className="flex flex-col gap-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">{t("rsvp.attending")}</dt>
                    <dd className="font-semibold tabular-nums">
                      {t("rsvp.attendingValue", {
                        guests: rsvpSummary.attendingGuests,
                        pax: rsvpSummary.attendingPax,
                      })}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">{t("rsvp.declined")}</dt>
                    <dd className="font-semibold tabular-nums">{rsvpSummary.declinedGuests}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted-foreground">{t("rsvp.pending")}</dt>
                    <dd className="font-semibold tabular-nums">{rsvpSummary.pendingGuests}</dd>
                  </div>
                </dl>
              )}
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
