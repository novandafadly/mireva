import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { BotanicalFlourish } from "@/components/botanical-flourish";
import { LateLabel } from "@/components/status-label";
import { requireUser } from "@/features/auth/session";
import { getBudgetData, type Payment } from "@/features/budget/queries";
import { AddPaymentForm, PaymentControls } from "@/features/budget/payment-forms";
import { getDashboardWedding } from "@/features/dashboard/queries";
import { canEdit, canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { dateInZone } from "@/lib/dates";
import { formatRupiah, sumRupiah } from "@/lib/money";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("payments");
  return { title: t("title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SECTIONS = ["scheduled", "paid", "cancelled"] as const;

export default async function PaymentsPage({
  params,
}: PageProps<"/app/w/[weddingId]/anggaran/pembayaran">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/anggaran/pembayaran`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const [t, budgetText] = await Promise.all([
    getTranslations("payments"),
    getTranslations("budget"),
  ]);
  if (!canView(context, "budget")) {
    return <p className="text-muted-foreground">{budgetText("noAccess")}</p>;
  }

  const [data, wedding, format] = await Promise.all([
    getBudgetData(weddingId),
    getDashboardWedding(weddingId),
    getFormatter(),
  ]);
  if (!data || !wedding) notFound();

  const editable = canEdit(context, "budget");
  const today = dateInZone(new Date(), wedding.timezone);
  const formatDate = (date: string) =>
    format.dateTime(new Date(`${date}T00:00:00Z`), { dateStyle: "medium", timeZone: "UTC" });

  // Item bernama sama di kategori berbeda dibedakan dengan nama kategorinya.
  const categoryNames = new Map(data.categories.map((category) => [category.id, category.name]));
  const itemOptions = data.items.map((item) => ({
    id: item.id,
    name: `${categoryNames.get(item.categoryId) ?? ""}: ${item.name}`,
  }));
  const itemNames = new Map(itemOptions.map((item) => [item.id, item.name]));
  const partyNames = new Map(data.parties.map((party) => [party.id, party.name]));

  const totalsByStatus = {
    scheduled: sumRupiah(
      data.payments.filter((p) => p.status === "scheduled").map((p) => p.amount),
    ),
    paid: sumRupiah(data.payments.filter((p) => p.status === "paid").map((p) => p.amount)),
    cancelled: sumRupiah(
      data.payments.filter((p) => p.status === "cancelled").map((p) => p.amount),
    ),
  };

  const details = (payment: Payment) => {
    const overdue =
      payment.status === "scheduled" && payment.dueDate !== null && payment.dueDate < today;
    const partyName = payment.paidByPartyId ? partyNames.get(payment.paidByPartyId) : null;
    return (
      <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
        <span>{t(`kinds.${payment.kind}`)}</span>
        {payment.status === "paid" && payment.paidAt ? (
          <span>{t("paidOn", { date: formatDate(payment.paidAt) })}</span>
        ) : (
          <span className="inline-flex flex-wrap items-center gap-x-2">
            {overdue ? <LateLabel>{t("overdue")}</LateLabel> : null}
            {payment.dueDate ? t("due", { date: formatDate(payment.dueDate) }) : t("noDue")}
          </span>
        )}
        {payment.method ? <span>{t("method", { method: payment.method })}</span> : null}
        {partyName ? <span>Pihak: {partyName}</span> : null}
      </p>
    );
  };

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <header className="flex flex-col gap-1">
        <Link
          href={`/app/w/${weddingId}/anggaran`}
          className="text-sm font-medium text-brand-text underline underline-offset-4"
        >
          ← {budgetText("toBudget")}
        </Link>
        <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
          {t("title")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("lead")}</p>
      </header>

      <section
        aria-label={t("title")}
        className="relative overflow-hidden rounded-3xl bg-nav p-6 text-nav-text shadow-card md:p-7"
      >
        <BotanicalFlourish className="absolute -right-8 -bottom-6 h-44 w-60 text-nav-label/60" />
        <dl className="relative grid gap-6 sm:grid-cols-3 sm:gap-0">
          <div className="sm:pr-6">
            <dt className="text-xs text-nav-label">{t("sections.scheduled")}</dt>
            <dd className="mt-1 text-2xl leading-none font-bold text-white tabular-nums md:text-3xl">
              {formatRupiah(totalsByStatus.scheduled)}
            </dd>
          </div>
          <div className="sm:border-l sm:border-nav-text/15 sm:px-6">
            <dt className="text-xs text-nav-label">{t("sections.paid")}</dt>
            <dd className="mt-1 text-2xl leading-none font-bold text-lime tabular-nums md:text-3xl">
              {formatRupiah(totalsByStatus.paid)}
            </dd>
          </div>
          <div className="sm:border-l sm:border-nav-text/15 sm:pl-6">
            <dt className="text-xs text-nav-label">{t("sections.cancelled")}</dt>
            <dd className="mt-1 text-2xl leading-none font-bold text-nav-label tabular-nums md:text-3xl">
              {formatRupiah(totalsByStatus.cancelled)}
            </dd>
          </div>
        </dl>
      </section>

      {editable ? (
        itemOptions.length > 0 ? (
          <AddPaymentForm weddingId={weddingId} items={itemOptions} parties={data.parties} />
        ) : (
          <p className="text-sm text-muted-foreground">{t("noItems")}</p>
        )
      ) : null}

      {data.payments.length === 0 ? <p className="text-muted-foreground">{t("empty")}</p> : null}

      {SECTIONS.map((status) => {
        const payments = data.payments.filter((payment) => payment.status === status);
        if (payments.length === 0) return null;
        const headingId = `payments-${status}`;
        return (
          <section key={status} className="flex flex-col gap-3" aria-labelledby={headingId}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2
                id={headingId}
                className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]"
              >
                {t(`sections.${status}`)}
              </h2>
              <p className="text-sm font-semibold tabular-nums">
                {formatRupiah(sumRupiah(payments.map((payment) => payment.amount)))}
              </p>
            </div>
            <ul className="flex flex-col gap-3">
              {payments.map((payment) => (
                <li
                  key={payment.id}
                  className="flex flex-col gap-2 rounded-3xl border border-border bg-card p-5 shadow-card"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-semibold">{payment.label}</h3>
                    <p className="font-semibold tabular-nums">{formatRupiah(payment.amount)}</p>
                  </div>
                  <p className="text-sm">{itemNames.get(payment.budgetItemId)}</p>
                  {details(payment)}
                  {payment.notes ? <p className="text-sm">{payment.notes}</p> : null}
                  {editable ? (
                    <PaymentControls
                      weddingId={weddingId}
                      payment={payment}
                      items={itemOptions}
                      parties={data.parties}
                      today={today}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
