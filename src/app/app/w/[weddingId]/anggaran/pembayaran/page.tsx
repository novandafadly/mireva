import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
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

  const details = (payment: Payment) => {
    const overdue =
      payment.status === "scheduled" && payment.dueDate !== null && payment.dueDate < today;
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
      </p>
    );
  };

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="font-heading text-3xl leading-tight font-extrabold">{t("title")}</h1>
        <p className="text-muted-foreground">{t("lead")}</p>
        <Link
          href={`/app/w/${weddingId}/anggaran`}
          className="flex min-h-11 items-center self-start font-semibold text-brand-text"
        >
          {budgetText("toBudget")}
        </Link>
      </header>

      {editable ? (
        itemOptions.length > 0 ? (
          <AddPaymentForm weddingId={weddingId} items={itemOptions} />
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
              <h2 id={headingId} className="font-heading text-lg leading-snug font-extrabold">
                {t(`sections.${status}`)}
              </h2>
              <p className="text-sm font-medium tabular-nums">
                {formatRupiah(sumRupiah(payments.map((payment) => payment.amount)))}
              </p>
            </div>
            <ul className="flex flex-col gap-3">
              {payments.map((payment) => (
                <li
                  key={payment.id}
                  className="flex flex-col gap-2 rounded-2xl border bg-card p-4 shadow-card"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-medium">{payment.label}</h3>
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
