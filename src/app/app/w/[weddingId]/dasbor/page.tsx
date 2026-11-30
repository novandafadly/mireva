import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { requireUser } from "@/features/auth/session";
import { summarizeBudget, upcomingPayments } from "@/features/budget/calc";
import { getBudgetData } from "@/features/budget/queries";
import { getDashboardWedding, listChecklistRows } from "@/features/dashboard/queries";
import { checklistProgress, focusThisWeek } from "@/features/dashboard/summary";
import { canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { dateInZone, daysUntil } from "@/lib/dates";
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

  const showBudget = canView(context, "budget");
  const [wedding, checklist, budget, t, format] = await Promise.all([
    getDashboardWedding(weddingId),
    listChecklistRows(weddingId),
    showBudget ? getBudgetData(weddingId) : null,
    getTranslations("dashboard"),
    getFormatter(),
  ]);
  if (!wedding) notFound();

  const now = new Date();
  const today = dateInZone(now, wedding.timezone);
  const formatDate = (date: string) =>
    format.dateTime(new Date(`${date}T00:00:00Z`), { dateStyle: "long", timeZone: "UTC" });

  const daysLeft = wedding.dateStart ? daysUntil(wedding.dateStart, now, wedding.timezone) : null;
  const progress = checklistProgress(checklist);
  const focus = focusThisWeek(checklist, today);
  const totals = budget ? summarizeBudget(budget).totals : null;
  const due = budget ? upcomingPayments(budget.payments, today) : [];
  const paymentLabels = new Map(budget?.payments.map((payment) => [payment.id, payment.label]));
  // Warna ember sama dengan halaman anggaran: posisi kategori dalam daftar.
  const bucketOf = (budgetItemId: string) => {
    const categoryId = budget?.items.find((item) => item.id === budgetItemId)?.categoryId;
    const index = budget?.categories.findIndex((category) => category.id === categoryId) ?? -1;
    return index < 0 ? undefined : (index % 8) + 1;
  };

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight">{context.displayName}</h1>
        {context.status === "archived" ? (
          <p className="text-sm text-muted-foreground">{t("archived")}</p>
        ) : null}
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        <section
          className="flex flex-col gap-1 rounded-xl bg-bloom p-5 text-bloom-foreground"
          aria-labelledby="countdown"
        >
          <h2 id="countdown" className="text-sm font-semibold">
            {t("countdown.label")}
          </h2>
          {daysLeft === null ? (
            <p className="text-xl font-bold">{t("countdown.unset")}</p>
          ) : (
            <>
              <p className="font-heading text-4xl font-bold tracking-tight tabular-nums">
                {daysLeft < 0 ? t("countdown.past") : t("countdown.days", { days: daysLeft })}
              </p>
              <p className="text-sm">
                {formatDate(wedding.dateStart!)}
                {wedding.dateIsFinal ? "" : ` · ${t("countdown.estimate")}`}
              </p>
            </>
          )}
        </section>

        <section
          className="flex flex-col gap-2 rounded-xl border bg-card shadow-card p-4"
          aria-labelledby="progress"
        >
          <h2 id="progress" className="text-sm font-medium text-muted-foreground">
            {t("checklist.label")}
          </h2>
          {progress.total === 0 ? (
            <p className="text-sm">{t("checklist.empty")}</p>
          ) : (
            <>
              <p className="font-heading text-4xl font-bold tracking-tight tabular-nums">
                {progress.percent}%
              </p>
              <div
                role="progressbar"
                aria-labelledby="progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress.percent}
                className="h-2 overflow-hidden rounded-full bg-muted"
              >
                <div className="h-full bg-primary" style={{ width: `${progress.percent}%` }} />
              </div>
              <p className="text-sm text-muted-foreground">
                {t("checklist.value", { done: progress.done, total: progress.total })}
              </p>
            </>
          )}
        </section>
      </div>

      <section className="flex flex-col gap-3" aria-labelledby="focus">
        <h2 id="focus" className="text-lg font-semibold">
          {t("focus.label")}
        </h2>
        {focus.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("focus.empty")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {focus.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/app/w/${weddingId}/checklist`}
                  className="flex min-h-11 flex-wrap items-baseline justify-between gap-2 rounded-xl border bg-card p-3 shadow-card hover:bg-muted"
                >
                  <span>{item.title}</span>
                  <span
                    className={
                      item.overdue ? "text-sm text-destructive" : "text-sm text-muted-foreground"
                    }
                  >
                    {item.overdue ? `${t("focus.overdue")} · ` : ""}
                    {t("focus.due", { date: formatDate(item.dueDate) })}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {totals ? (
        <section
          className="flex flex-col gap-3 rounded-xl border bg-card shadow-card p-4"
          aria-labelledby="budget"
        >
          <h2 id="budget" className="text-sm font-medium text-muted-foreground">
            {t("budget.label")}
          </h2>
          {totals.totalBudget === 0 && totals.estimate === 0 && totals.committed === 0 ? (
            <p className="text-sm">{t("budget.unset")}</p>
          ) : (
            <dl className="flex flex-wrap gap-3">
              {[
                ...(totals.totalBudget > 0
                  ? [{ label: t("budget.total"), value: totals.totalBudget }]
                  : []),
                { label: t("budget.allocated"), value: totals.estimate },
                { label: t("budget.committed"), value: totals.committed },
                { label: t("budget.realized"), value: totals.realized },
                ...(totals.totalBudget > 0 && !totals.over
                  ? [{ label: t("budget.remaining"), value: totals.totalBudget - totals.committed }]
                  : []),
              ].map((stat) => (
                <div key={stat.label} className="grow basis-36">
                  <dt className="text-sm text-muted-foreground">{stat.label}</dt>
                  <dd className="text-lg font-semibold tabular-nums">{formatRupiah(stat.value)}</dd>
                </div>
              ))}
            </dl>
          )}
          {totals.over ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {t("budget.over", { amount: formatRupiah(totals.overBy) })}
            </p>
          ) : null}
          {totals.planOverBy > 0 ? (
            <p role="alert" className="text-sm text-destructive">
              {t("budget.planOver", { amount: formatRupiah(totals.planOverBy) })}
            </p>
          ) : null}
          <Link
            href={`/app/w/${weddingId}/anggaran`}
            className="flex min-h-11 items-center self-start text-sm font-medium underline underline-offset-4"
          >
            {t("budget.open")}
          </Link>
        </section>
      ) : null}

      {totals ? (
        <section className="flex flex-col gap-3" aria-labelledby="payments">
          <h2 id="payments" className="text-lg font-semibold">
            {t("payments.label")}
          </h2>
          {due.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("payments.empty")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {due.map((payment) => (
                <li key={payment.id} data-bucket={bucketOf(payment.budgetItemId)}>
                  <Link
                    href={`/app/w/${weddingId}/anggaran/pembayaran`}
                    className="flex min-h-11 flex-wrap items-baseline justify-between gap-2 rounded-xl border bg-card p-3 shadow-card hover:bg-muted"
                  >
                    <span className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="size-2.5 shrink-0 rounded-full bg-bucket"
                      />
                      {paymentLabels.get(payment.id)}
                    </span>
                    <span className="font-medium tabular-nums">{formatRupiah(payment.amount)}</span>
                    <span
                      className={`w-full text-sm ${
                        payment.overdue ? "text-destructive" : "text-muted-foreground"
                      }`}
                    >
                      {payment.overdue ? `${t("payments.overdue")} · ` : ""}
                      {payment.dueDate
                        ? t("payments.due", { date: formatDate(payment.dueDate) })
                        : t("payments.noDue")}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}
