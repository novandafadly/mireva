import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CalendarHeart,
  CreditCard,
  ListChecks,
  UserCheck,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { getFormatter, getTranslations } from "next-intl/server";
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
import { BentoTile, type BentoTone } from "@/features/dashboard/bento-tile";
import { bentoTiles, type TileKey } from "@/features/dashboard/bento-layout";
import { CountdownTimeline } from "@/features/dashboard/countdown-card";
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

  const tiles = bentoTiles({
    budget: showBudget && totals !== null,
    planning: progress !== null,
    guests: rsvpSummary !== null,
    date: daysLeft !== null && wedding.dateStart !== null,
  });
  const base = `/app/w/${weddingId}`;
  const nextPayment = due[0];
  const left = totals ? totals.totalBudget - totals.committed : 0;
  const usedPercent =
    totals && totals.totalBudget > 0
      ? Math.min(100, Math.round((totals.committed * 100) / totals.totalBudget))
      : 0;
  const BIG = "font-heading leading-none font-extrabold tabular-nums";

  const tileBody: Record<
    TileKey,
    { label: string; href: string; tone: BentoTone; icon: LucideIcon; body: ReactNode }
  > = {
    budget: {
      label: t("bento.budgetLeft"),
      href: `${base}/anggaran`,
      tone: "brand",
      icon: Wallet,
      body:
        totals === null ? null : totals.totalBudget === 0 ? (
          <p className="font-semibold text-pretty">{t("bento.budgetUnset")}</p>
        ) : (
          <>
            <p className={`${BIG} text-4xl md:text-5xl`}>{formatRupiah(Math.max(left, 0))}</p>
            <ProgressBar
              onBrand
              percent={usedPercent}
              label={t("bento.budgetUsed", {
                used: formatRupiah(totals.committed),
                total: formatRupiah(totals.totalBudget),
              })}
            />
            <p className="font-semibold">
              {t("bento.budgetUsed", {
                used: formatRupiah(totals.committed),
                total: formatRupiah(totals.totalBudget),
              })}
            </p>
            {totals.over ? (
              <p role="alert" className="font-bold">
                {t("budget.over", { amount: formatRupiah(totals.overBy) })}
              </p>
            ) : null}
            {totals.planOverBy > 0 ? (
              <p role="alert" className="font-bold">
                {t("budget.planOver", { amount: formatRupiah(totals.planOverBy) })}
              </p>
            ) : null}
          </>
        ),
    },
    payments: {
      label: t("bento.paymentsLabel"),
      href: `${base}/anggaran/pembayaran`,
      tone: "yellow",
      icon: CreditCard,
      body: nextPayment ? (
        <>
          <p className="text-lg leading-snug font-bold text-pretty">
            {paymentLabels.get(nextPayment.id)}
          </p>
          <p className={`${BIG} text-3xl`}>{formatRupiah(nextPayment.amount)}</p>
          <p className={nextPayment.overdue ? "font-bold text-late" : "font-semibold"}>
            {nextPayment.dueDate
              ? nextPayment.overdue
                ? t("bento.paymentsLate", { days: daysBetween(nextPayment.dueDate, today) })
                : t("bento.paymentsDue", { date: formatShort(nextPayment.dueDate) })
              : t("payments.noDue")}
          </p>
        </>
      ) : (
        <p className="font-semibold">{t("bento.paymentsEmpty")}</p>
      ),
    },
    countdown: {
      label: t("countdown.label"),
      href: `${base}/checklist`,
      tone: "peach",
      icon: CalendarHeart,
      body:
        daysLeft === null || !wedding.dateStart ? null : (
          <>
            <p className={`${BIG} text-6xl`}>{Math.max(daysLeft, 0)}</p>
            <p className="font-bold">
              {daysLeft < 0
                ? t("bento.daysPast")
                : daysLeft === 0
                  ? t("bento.daysToday")
                  : t("bento.daysLeft")}
            </p>
            <p className="text-muted-foreground">{formatDate(wedding.dateStart)}</p>
            {wedding.dateIsFinal ? null : (
              <p className="text-muted-foreground">{t("countdown.estimate")}</p>
            )}
            <CountdownTimeline timeline={countdownTimeline(wedding.dateStart, today)} />
          </>
        ),
    },
    checklist: {
      label: t("bento.checklistLabel"),
      href: `${base}/checklist`,
      tone: "purple",
      icon: ListChecks,
      body:
        progress === null ? null : progress.total === 0 ? (
          <p className="font-semibold">{t("bento.checklistEmpty")}</p>
        ) : (
          <>
            <p className="flex items-baseline gap-1">
              <span className={`${BIG} text-5xl`}>{progress.done}</span>
              <span className="text-xl font-bold">/{progress.total}</span>
            </p>
            <p className="font-bold">{t("bento.checklistDone")}</p>
            <ProgressBar
              percent={progress.percent}
              label={t("checklist.value", { done: progress.done, total: progress.total })}
            />
          </>
        ),
    },
    rsvp: {
      label: t("bento.rsvpLabel"),
      href: `${base}/tamu`,
      tone: "white",
      icon: UserCheck,
      body:
        rsvpSummary === null ? null : rsvpSummary.totalGuests === 0 ? (
          <p className="font-semibold">{t("bento.rsvpEmpty")}</p>
        ) : (
          <>
            <p className={`${BIG} text-5xl`}>{rsvpSummary.attendingPax}</p>
            <p className="font-bold">{t("bento.rsvpAttending")}</p>
            <p className="text-muted-foreground">
              {t("bento.rsvpPending", { count: rsvpSummary.pendingGuests })}
            </p>
          </>
        ),
    },
  };

  const canAdd = context.status !== "archived";
  const PILL =
    "flex min-h-14 items-center justify-center rounded-full border-2 border-edge bg-card px-4 text-center font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="font-heading text-[2.75rem] leading-none font-extrabold tracking-[-0.03em] md:text-6xl">
          {t("greeting")}
        </h1>
        <p className="mt-2 font-semibold text-muted-foreground">{context.displayName}</p>
        {context.status === "archived" ? (
          <p className="mt-1 text-muted-foreground">{t("archived")}</p>
        ) : null}
        {daysLeft === null ? (
          <p className="mt-1 text-muted-foreground">{t("countdown.unset")}</p>
        ) : null}
      </header>

      {tiles.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          {tiles.map((tile) => {
            const { label, href, tone, icon, body } = tileBody[tile.key];
            return (
              <BentoTile
                key={tile.key}
                label={label}
                href={href}
                tone={tone}
                wide={tile.wide}
                icon={icon}
              >
                {body}
              </BentoTile>
            );
          })}
        </div>
      ) : null}

      {canAdd && (showBudget || showGuests) ? (
        <div className="grid grid-cols-2 gap-3">
          {showBudget ? (
            <Link href={`${base}/anggaran`} className={PILL}>
              {t("bento.addBudget")}
            </Link>
          ) : null}
          {showGuests ? (
            <Link href={`${base}/tamu`} className={PILL}>
              {t("bento.addGuest")}
            </Link>
          ) : null}
        </div>
      ) : null}

      {focus ? (
        <Card className="px-4 md:px-6">
          <h2 className="font-heading text-xl leading-snug font-extrabold">
            {t("bento.focusLabel")}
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
    </div>
  );
}
