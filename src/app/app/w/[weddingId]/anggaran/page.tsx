import type { Metadata } from "next";
import Link from "next/link";
import { Info } from "lucide-react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { LateLabel } from "@/components/status-label";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/features/auth/session";
import {
  AddCategoryForm,
  AddItemForm,
  CategoryControls,
  ItemControls,
} from "@/features/budget/budget-forms";
import { effectivePax, summarizeBudget, type Amounts } from "@/features/budget/calc";
import { categoryColor, compactRupiah } from "@/features/budget/category-colors";
import { CategoryIcon } from "@/features/budget/category-icon";
import { DEFAULT_ICON } from "@/features/budget/icons";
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
  const iconById = new Map(categories.map((category) => [category.id, category.icon]));
  const itemsById = new Map(data.items.map((item) => [item.id, item]));

  const percentOf = (part: number, whole: number) =>
    whole === 0 ? 0 : Math.round((part * 100) / whole);

  /** Estimasi, realisasi, terikat dengan penanda warna, lalu bar dan persen terpakai. */
  const figures = (amounts: Amounts, name: string) => {
    const scale = Math.max(amounts.estimate, amounts.committed, 1);
    return (
      <>
        <dl className="flex flex-col">
          {(
            [
              ["estimate", "bg-track border border-line"],
              ["realized", "bg-primary"],
              ["committed", "bg-btn-soft"],
            ] as const
          ).map(([key, swatch]) => (
            <div key={key} className="flex min-h-7 items-center justify-between gap-3">
              <dt className="flex items-center gap-2 text-muted-foreground">
                <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-sm ${swatch}`} />
                {t(`row.${key}`)}
              </dt>
              <dd
                className={`font-semibold whitespace-nowrap tabular-nums ${
                  key === "committed" && amounts.over ? "text-late" : ""
                }`}
              >
                {formatRupiah(amounts[key])}
              </dd>
            </div>
          ))}
        </dl>
        <div
          role="img"
          aria-label={t("row.barLabel", {
            name,
            realized: percentOf(amounts.realized, amounts.estimate),
            committed: percentOf(amounts.committed, amounts.estimate),
          })}
          className="relative py-1"
        >
          <div className="relative h-3.5 overflow-hidden rounded-sm bg-track">
            <div
              className="absolute inset-y-0 left-0 bg-btn-soft"
              style={{ width: `${(amounts.committed / scale) * 100}%` }}
            />
            <div
              className="absolute inset-y-0 left-0 bg-primary"
              style={{ width: `${(amounts.realized / scale) * 100}%` }}
            />
          </div>
          {amounts.over ? (
            <span
              aria-hidden="true"
              className="absolute inset-y-0 w-0.5 bg-foreground"
              style={{ left: `${(amounts.estimate / scale) * 100}%` }}
            />
          ) : null}
        </div>
        <p className="text-muted-foreground">
          {amounts.percentUsed === null
            ? t("usedUnknown")
            : t("used", { percent: amounts.percentUsed })}
        </p>
      </>
    );
  };

  const left = hasTotal ? Math.max(0, totals.totalBudget - totals.committed) : null;
  const segments = summary.categories
    .map((category, index) => ({ category, color: categoryColor(index) }))
    .filter(({ category }) => category.committed > 0);
  const barTotal = hasTotal ? Math.max(totals.totalBudget, totals.committed) : totals.committed;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl leading-tight font-extrabold">{t("title")}</h1>
          <p className="mt-1 text-muted-foreground">{t("lead")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/app/w/${weddingId}/anggaran/lanjutan`}
            className={buttonVariants({ variant: "outline" })}
          >
            Keuangan Lanjutan
          </Link>
          <Link
            href={`/app/w/${weddingId}/anggaran/amplop-kado`}
            className={buttonVariants({ variant: "outline" })}
          >
            Amplop &amp; Kado
          </Link>
          <Link
            href={`/app/w/${weddingId}/anggaran/pindai-struk`}
            className={buttonVariants({ variant: "outline" })}
          >
            Pindai Struk AI
          </Link>
          <Link
            href={`/app/w/${weddingId}/anggaran/pembayaran`}
            className={buttonVariants({ variant: "outline" })}
          >
            {t("toPayments")}
          </Link>
        </div>
      </header>

      <section
        aria-label={t("summary.total")}
        className="rounded-2xl border bg-card p-4 shadow-card md:p-6"
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            {left !== null ? (
              <div className="flex items-baseline gap-3">
                <span className="font-semibold">{t("summary.left")}</span>
                <span className="font-heading text-3xl leading-tight font-extrabold tabular-nums md:text-[2.5rem]">
                  {formatRupiah(left)}
                </span>
              </div>
            ) : (
              <div className="flex items-baseline gap-3">
                <span className="font-semibold">{t("summary.committed")}</span>
                <span className="font-heading text-3xl leading-tight font-extrabold tabular-nums md:text-[2.5rem]">
                  {formatRupiah(totals.committed)}
                </span>
              </div>
            )}
            <span className="whitespace-nowrap text-muted-foreground tabular-nums">
              {hasTotal
                ? t("summary.committedOf", {
                    committed: formatRupiah(totals.committed),
                    total: formatRupiah(totals.totalBudget),
                  })
                : t("summary.total") + ": " + t("summary.unset")}
            </span>
          </div>

          {barTotal > 0 ? (
            <div
              role="img"
              aria-label={t("summary.barLabel", {
                total: hasTotal ? formatRupiah(totals.totalBudget) : t("summary.unset"),
                committed: formatRupiah(totals.committed),
                left: formatRupiah(left ?? 0),
              })}
              className="flex gap-0.5"
            >
              {segments.map(({ category, color }) => (
                <span
                  key={category.id}
                  title={t("summary.segmentTitle", {
                    name: category.name,
                    amount: formatRupiah(category.committed),
                  })}
                  className={`h-7 min-w-0 overflow-hidden rounded-sm pl-2 text-xs leading-7 font-semibold whitespace-nowrap ${color.bg} ${color.fg}`}
                  style={{ flex: `${category.committed} 1 0%` }}
                >
                  {percentOf(category.committed, barTotal) >= 8
                    ? compactRupiah(category.committed)
                    : null}
                </span>
              ))}
              {left ? (
                <span
                  title={t("summary.segmentTitle", {
                    name: t("summary.left"),
                    amount: formatRupiah(left),
                  })}
                  className="h-7 min-w-0 overflow-hidden rounded-sm bg-track pl-2 text-xs leading-7 font-semibold whitespace-nowrap text-muted-foreground"
                  style={{ flex: `${left} 1 0%` }}
                >
                  {compactRupiah(left)}
                </span>
              ) : null}
            </div>
          ) : null}

          <ul className="flex flex-wrap gap-x-4 gap-y-2">
            {segments.map(({ category, color }) => (
              <li key={category.id} className="inline-flex items-center gap-2">
                <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-sm ${color.bg}`} />
                {category.name}
              </li>
            ))}
            {left ? (
              <li className="inline-flex items-center gap-2 text-muted-foreground">
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 rounded-sm border border-line bg-track"
                />
                {t("summary.left")}
              </li>
            ) : null}
          </ul>

          <dl className="flex flex-wrap gap-x-6 gap-y-2">
            {[
              [t("summary.estimate"), totals.estimate],
              [t("summary.realized"), totals.realized],
            ].map(([label, value]) => (
              <div key={label as string} className="flex items-baseline gap-2">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-semibold tabular-nums">{formatRupiah(value as number)}</dd>
              </div>
            ))}
          </dl>

          {totals.over ? (
            <p role="alert">
              <LateLabel>{t("alerts.over", { amount: formatRupiah(totals.overBy) })}</LateLabel>
            </p>
          ) : null}
          {totals.planOverBy > 0 ? (
            <p role="alert">
              <LateLabel>
                {t("alerts.planOver", { amount: formatRupiah(totals.planOverBy) })}
              </LateLabel>
            </p>
          ) : null}
          <p className="flex gap-2 text-pretty text-muted-foreground">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} />
            {t("summary.note")}
          </p>
        </div>
      </section>

      <h2 className="font-heading text-lg leading-snug font-extrabold">
        {t("summary.sectionTitle")}
      </h2>

      {editable ? (
        <AddCategoryForm
          weddingId={weddingId}
          existingNames={categories.map((category) => category.name)}
        />
      ) : null}

      {summary.categories.length === 0 ? (
        <p className="text-muted-foreground">{t("empty")}</p>
      ) : null}

      <div className="grid items-start gap-5 md:grid-cols-[repeat(auto-fit,minmax(min(26rem,100%),1fr))]">
        {summary.categories.map((category, index) => {
          const headingId = `category-${category.id}`;
          return (
            <section
              key={category.id}
              className={`overflow-hidden rounded-2xl border bg-card shadow-card ${
                category.over ? "border-late" : ""
              }`}
              aria-labelledby={headingId}
            >
              <div className="flex items-center justify-between gap-3 border-b border-line-2 px-5 py-3">
                <span className="flex items-center gap-2">
                  <span
                    className={`grid size-8 shrink-0 place-items-center rounded-full ${categoryColor(index).bg} ${categoryColor(index).fg}`}
                  >
                    <CategoryIcon
                      name={iconById.get(category.id) ?? DEFAULT_ICON}
                      className="size-4"
                    />
                  </span>
                  <h2 id={headingId} className="font-heading text-lg leading-snug font-extrabold">
                    {category.name}
                  </h2>
                </span>
                {category.over ? (
                  <LateLabel>
                    {t("alerts.categoryOver", { amount: formatRupiah(category.overBy) })}
                  </LateLabel>
                ) : null}
              </div>
              <div className="flex flex-col gap-2 px-5 py-3">
                {figures(category, category.name)}

                {category.items.length === 0 ? (
                  <p className="text-muted-foreground">{t("emptyCategory")}</p>
                ) : (
                  <ul className="mt-1 flex flex-col divide-y divide-line-2 border-t border-line-2">
                    {category.items.map((line) => {
                      const item = itemsById.get(line.id)!;
                      return (
                        <li key={item.id} className="flex flex-col gap-2 py-3">
                          <h3 className="font-semibold">{item.name}</h3>
                          {item.pricingMode === "per_pax" ? (
                            <p className="text-muted-foreground">
                              {t("perPax", {
                                price: formatRupiah(item.unitPrice ?? 0),
                                pax: effectivePax(item, data.guestEstimate, data.rsvpAttendingPax),
                              })}
                            </p>
                          ) : null}
                          {figures(line, item.name)}
                          {line.over ? (
                            <p>
                              <LateLabel>
                                {t("alerts.itemOver", { amount: formatRupiah(line.overBy) })}
                              </LateLabel>
                            </p>
                          ) : null}
                          {item.notes ? <p>{item.notes}</p> : null}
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
                      category={{
                        id: category.id,
                        name: category.name,
                        icon: iconById.get(category.id) ?? DEFAULT_ICON,
                      }}
                    />
                  </>
                ) : null}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
