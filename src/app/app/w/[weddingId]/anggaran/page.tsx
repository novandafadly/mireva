import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/features/auth/session";
import {
  AddCategoryForm,
  AddItemForm,
  CategoryControls,
  ItemControls,
} from "@/features/budget/budget-forms";
import { summarizeBudget, type Amounts } from "@/features/budget/calc";
import { getBudgetData } from "@/features/budget/queries";
import { canEdit, canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { formatRupiah } from "@/lib/money";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("budget");
  return { title: t("title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function BudgetPage({ params }: PageProps<"/app/w/[weddingId]/anggaran">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/anggaran`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const t = await getTranslations("budget");
  if (!canView(context, "budget")) {
    return <p className="text-muted-foreground">{t("noAccess")}</p>;
  }

  const data = await getBudgetData(weddingId);
  if (!data) notFound();

  const editable = canEdit(context, "budget");
  const summary = summarizeBudget(data);
  const { totals } = summary;
  const hasTotal = totals.totalBudget > 0;
  const categories = data.categories;
  const itemsById = new Map(data.items.map((item) => [item.id, item]));

  /** Persentase terpakai dalam teks, plus batang untuk yang melihat. */
  const usage = (amounts: Amounts) => (
    <div className="flex flex-col gap-1">
      {amounts.percentUsed === null ? null : (
        <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted">
          <div
            className={`h-full rounded-full ${amounts.over ? "bg-destructive" : "bg-bucket"}`}
            style={{ width: `${Math.min(100, amounts.percentUsed)}%` }}
          />
        </div>
      )}
      <p
        className={`text-sm ${amounts.over ? "font-semibold text-destructive" : "text-muted-foreground"}`}
      >
        {amounts.percentUsed === null
          ? t("usedUnknown")
          : t("used", { percent: amounts.percentUsed })}
      </p>
    </div>
  );

  const figures = (amounts: Amounts) => (
    // Di layar sempit tiap angka satu baris, supaya nominal tidak terpotong.
    <dl className="grid gap-1 text-sm sm:grid-cols-3 sm:gap-2">
      {(["estimate", "realized", "committed"] as const).map((key) => (
        <div key={key} className="flex justify-between gap-3 sm:flex-col sm:gap-0">
          <dt className="text-muted-foreground">{t(`row.${key}`)}</dt>
          <dd className="font-semibold tabular-nums">{formatRupiah(amounts[key])}</dd>
        </div>
      ))}
    </dl>
  );

  const stats = [
    {
      label: t("summary.total"),
      value: hasTotal ? formatRupiah(totals.totalBudget) : t("summary.unset"),
    },
    { label: t("summary.estimate"), value: formatRupiah(totals.estimate) },
    {
      label: t("summary.committed"),
      value: formatRupiah(totals.committed),
      hint: t("summary.committedHint"),
    },
    { label: t("summary.realized"), value: formatRupiah(totals.realized) },
    ...(hasTotal && !totals.over
      ? [
          {
            label: t("summary.remaining"),
            value: formatRupiah(totals.totalBudget - totals.committed),
          },
        ]
      : []),
  ];

  return (
    <div data-wide className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("lead")}</p>
        <Link
          href={`/app/w/${weddingId}/anggaran/pembayaran`}
          className="flex min-h-11 items-center self-start text-sm font-medium underline underline-offset-4"
        >
          {t("toPayments")}
        </Link>
      </header>

      <div className="flex flex-col gap-3 rounded-xl border bg-card shadow-card p-4">
        <dl className="flex flex-wrap gap-3">
          {stats.map((stat) => (
            <div key={stat.label} className="grow basis-36">
              <dt className="text-sm text-muted-foreground">{stat.label}</dt>
              <dd className="font-semibold tabular-nums">{stat.value}</dd>
              {stat.hint ? <dd className="text-xs text-muted-foreground">{stat.hint}</dd> : null}
            </div>
          ))}
        </dl>
        {totals.over ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {t("alerts.over", { amount: formatRupiah(totals.overBy) })}
          </p>
        ) : null}
        {totals.planOverBy > 0 ? (
          <p role="alert" className="text-sm text-destructive">
            {t("alerts.planOver", { amount: formatRupiah(totals.planOverBy) })}
          </p>
        ) : null}
      </div>

      {editable ? <AddCategoryForm weddingId={weddingId} /> : null}

      {summary.categories.length === 0 ? (
        <p className="text-muted-foreground">{t("empty")}</p>
      ) : null}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {summary.categories.map((category, index) => {
          const headingId = `category-${category.id}`;
          return (
            <section
              key={category.id}
              data-bucket={(index % 8) + 1}
              className={`flex flex-col gap-3 rounded-xl border bg-card shadow-card p-4 ${category.over ? "border-destructive/60" : ""}`}
              aria-labelledby={headingId}
            >
              <h2
                id={headingId}
                className="flex items-center gap-2 rounded-lg bg-bucket-tint px-3 py-2 text-lg font-bold text-bucket-ink"
              >
                <span aria-hidden="true" className="size-3 shrink-0 rounded-full bg-bucket" />
                {category.name}
              </h2>
              {figures(category)}
              {usage(category)}
              {category.over ? (
                <p className="text-sm font-medium text-destructive">
                  {t("alerts.categoryOver", { amount: formatRupiah(category.overBy) })}
                </p>
              ) : null}

              {category.items.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("emptyCategory")}</p>
              ) : (
                <ul className="flex flex-col divide-y border-t">
                  {category.items.map((line) => {
                    const item = itemsById.get(line.id)!;
                    return (
                      <li key={item.id} className="flex flex-col gap-2 py-3">
                        <h3 className="font-medium">{item.name}</h3>
                        {item.pricingMode === "per_pax" ? (
                          <p className="text-sm text-muted-foreground">
                            {t("perPax", {
                              price: formatRupiah(item.unitPrice ?? 0),
                              pax:
                                item.paxBasis === "manual"
                                  ? (item.paxManual ?? 0)
                                  : data.guestEstimate,
                            })}
                          </p>
                        ) : null}
                        {figures(line)}
                        {line.over ? (
                          <p className="text-sm font-medium text-destructive">
                            {t("alerts.itemOver", { amount: formatRupiah(line.overBy) })}
                          </p>
                        ) : null}
                        {item.notes ? <p className="text-sm">{item.notes}</p> : null}
                        {editable ? (
                          <ItemControls
                            weddingId={weddingId}
                            item={item}
                            categories={categories}
                            guestEstimate={data.guestEstimate}
                          />
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}

              {editable ? (
                <>
                  <AddItemForm
                    weddingId={weddingId}
                    categoryId={category.id}
                    categories={categories}
                    guestEstimate={data.guestEstimate}
                  />
                  <CategoryControls
                    weddingId={weddingId}
                    category={{ id: category.id, name: category.name }}
                  />
                </>
              ) : null}
            </section>
          );
        })}
      </div>
    </div>
  );
}
