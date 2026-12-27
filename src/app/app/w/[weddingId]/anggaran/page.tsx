import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Check, ChevronRight, Info, ReceiptText, ShieldCheck } from "lucide-react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BotanicalFlourish } from "@/components/botanical-flourish";
import { LateLabel } from "@/components/status-label";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/features/auth/session";
import { BudgetDonut } from "@/features/budget/budget-donut";
import {
  AddCategoryForm,
  AddItemForm,
  CategoryControls,
  ItemControls,
} from "@/features/budget/budget-forms";
import { effectivePax, summarizeBudget, type Amounts } from "@/features/budget/calc";
import { categoryColor, compactRupiah } from "@/features/budget/category-colors";
import { CategoryIcon } from "@/features/budget/category-icon";
import { GuestSimulator } from "@/features/budget/guest-simulator";
import { DEFAULT_ICON } from "@/features/budget/icons";
import { getBudgetData } from "@/features/budget/queries";
import { canEdit, canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { formatRupiah } from "@/lib/money";
import { isAiAvailable } from "@/lib/ai/availability";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("budget");
  return { title: t("title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function formatCompactMoney(amount: number): string {
  if (amount === 0) return "Rp0";
  if (amount >= 1_000_000) return `Rp${compactRupiah(amount)}`;
  return formatRupiah(amount);
}

function categoryStatus(
  cat: { committed: number; realized: number },
  committedLabel: string,
): { label: string; cls: string; done: boolean } {
  if (cat.committed > 0 && cat.realized >= cat.committed) {
    return { label: "Lunas", cls: "bg-ok-wash text-ok", done: true };
  }
  if (cat.realized > 0) return { label: "Cicilan", cls: "bg-soon-wash text-soon", done: false };
  return { label: committedLabel, cls: "bg-komitmen-wash text-komitmen", done: false };
}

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
  const base = `/app/w/${weddingId}`;

  const percentOf = (part: number, whole: number) =>
    whole === 0 ? 0 : Math.round((part * 100) / whole);

  /** Estimasi, realisasi, dan komitmen per kartu kategori/item. */
  const figures = (amounts: Amounts, name: string) => {
    const scale = Math.max(amounts.estimate, amounts.committed, 1);
    return (
      <>
        <dl className="flex flex-col">
          {(
            [
              ["estimate", "bg-track border border-border"],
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
          <div className="relative h-3 overflow-hidden rounded-full bg-track">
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
        <p className="text-xs text-muted-foreground">
          {amounts.percentUsed === null
            ? t("usedUnknown")
            : t("used", { percent: amounts.percentUsed })}
        </p>
      </>
    );
  };

  const remaining = hasTotal ? totals.totalBudget - totals.committed : null;
  const donutSegments = summary.categories.map((category) => ({
    id: category.id,
    name: category.name,
    amount: category.committed > 0 ? category.committed : category.estimate,
  }));

  const simItems = data.items.map((item) => ({
    id: item.id,
    pricingMode: item.pricingMode,
    unitPrice: item.unitPrice,
    estimate:
      item.pricingMode === "per_pax"
        ? (item.unitPrice ?? 0) * effectivePax(item, data.guestEstimate, data.rsvpAttendingPax)
        : item.estimatedAmount,
  }));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
            {t("title")}
          </h1>
          <span className="hidden h-5 w-px bg-border sm:inline-block" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">{context.displayName}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <GuestSimulator
            items={simItems}
            initialGuests={data.guestEstimate}
            totalBudget={totals.totalBudget}
          />
          {isAiAvailable() ? (
            <Link href={`${base}/anggaran/pindai-struk`} className={buttonVariants()}>
              <ReceiptText aria-hidden="true" className="size-4" strokeWidth={1.6} />
              Pindai struk
            </Link>
          ) : null}
        </div>
      </header>

      {/* Banner ringkasan plum gelap botani (D-042) */}
      <section
        aria-label={t("summary.total")}
        className="relative overflow-hidden rounded-3xl bg-nav p-6 text-nav-text shadow-card md:p-7"
      >
        <BotanicalFlourish className="absolute -right-8 -bottom-6 h-44 w-60 text-nav-label/60" />
        <dl className="relative grid grid-cols-2 gap-6 md:grid-cols-4 md:gap-0">
          <div className="md:pr-6">
            <dt className="text-xs text-nav-label">Pagu</dt>
            <dd className="mt-1 text-2xl leading-none font-bold text-white tabular-nums md:text-3xl">
              {hasTotal ? formatCompactMoney(totals.totalBudget) : t("summary.unset")}
            </dd>
          </div>
          <div className="md:border-l md:border-nav-text/15 md:px-6">
            <dt className="text-xs text-nav-label">{t("summary.committed")}</dt>
            <dd className="mt-1 text-2xl leading-none font-bold text-white tabular-nums md:text-3xl">
              {formatCompactMoney(totals.committed)}
            </dd>
          </div>
          <div className="md:border-l md:border-nav-text/15 md:px-6">
            <dt className="text-xs text-nav-label">Sudah dibayar</dt>
            <dd className="mt-1 text-2xl leading-none font-bold text-white tabular-nums md:text-3xl">
              {formatCompactMoney(totals.realized)}
            </dd>
          </div>
          <div className="md:border-l md:border-nav-text/15 md:pl-6">
            <dt className="flex items-center gap-1.5 text-xs text-nav-label">
              <ShieldCheck aria-hidden="true" className="size-4 text-lime" strokeWidth={1.6} />
              {remaining !== null && remaining < 0 ? "Melewati pagu" : "Sisa aman"}
            </dt>
            <dd
              className={`mt-1 text-2xl leading-none font-bold tabular-nums md:text-3xl ${
                remaining !== null && remaining < 0 ? "text-late-wash" : "text-lime"
              }`}
            >
              {remaining === null
                ? "—"
                : remaining < 0
                  ? `-${formatCompactMoney(Math.abs(remaining))}`
                  : formatCompactMoney(remaining)}
            </dd>
          </div>
        </dl>
      </section>

      {totals.over ? (
        <p role="alert">
          <LateLabel>{t("alerts.over", { amount: formatRupiah(totals.overBy) })}</LateLabel>
        </p>
      ) : null}
      {totals.planOverBy > 0 ? (
        <p role="alert">
          <LateLabel>{t("alerts.planOver", { amount: formatRupiah(totals.planOverBy) })}</LateLabel>
        </p>
      ) : null}

      {/* Grid utama: Alokasi donat (kiri) + Pembayaran vendor (kanan) */}
      <div className="grid items-start gap-6 lg:grid-cols-[0.9fr_1.45fr]">
        <section className="rounded-3xl border border-border bg-card p-6 shadow-card">
          <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
            Alokasi anggaran
          </h2>
          <div className="mt-5">
            {donutSegments.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("empty")}</p>
            ) : (
              <BudgetDonut
                segments={donutSegments}
                total={totals.committed > 0 ? totals.committed : totals.estimate}
                centerLabel={totals.committed > 0 ? t("summary.committed") : t("summary.estimate")}
              />
            )}
          </div>
        </section>

        <section className="overflow-hidden rounded-3xl border border-border bg-card p-6 shadow-card">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
              Pembayaran vendor
            </h2>
            <Link
              href={`${base}/anggaran/pembayaran`}
              className="inline-flex items-center gap-1 text-sm font-medium text-brand-text hover:underline"
            >
              Lihat semua
              <ArrowUpRight aria-hidden="true" className="size-4" strokeWidth={1.6} />
            </Link>
          </div>

          {summary.categories.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">{t("empty")}</p>
          ) : (
            <>
              <div className="mt-4 hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[30rem] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
                      <th className="py-2.5 pr-3">Pos</th>
                      <th className="py-2.5 px-3">Nilai kontrak</th>
                      <th className="py-2.5 px-3">Dibayar</th>
                      <th className="py-2.5 pl-3">Status</th>
                      <th className="py-2.5 pl-2" aria-label="Buka" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/80">
                    {summary.categories.map((cat, index) => {
                      const status = categoryStatus(cat, t("summary.committed"));
                      return (
                        <tr key={cat.id}>
                          <td className="py-3 pr-3">
                            <span className="flex items-center gap-3">
                              <span
                                className={`grid size-9 shrink-0 place-items-center rounded-xl ${categoryColor(index).bg} ${categoryColor(index).fg}`}
                              >
                                <CategoryIcon
                                  name={iconById.get(cat.id) ?? DEFAULT_ICON}
                                  className="size-4"
                                />
                              </span>
                              <span className="font-semibold text-foreground">{cat.name}</span>
                            </span>
                          </td>
                          <td className="px-3 font-medium whitespace-nowrap tabular-nums">
                            {formatCompactMoney(cat.committed)}
                          </td>
                          <td className="px-3 font-medium whitespace-nowrap tabular-nums">
                            {formatCompactMoney(cat.realized)}
                          </td>
                          <td className="pl-3">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap ${status.cls}`}
                            >
                              {status.done ? (
                                <Check aria-hidden="true" className="size-3.5" strokeWidth={2} />
                              ) : null}
                              {status.label}
                            </span>
                          </td>
                          <td className="pl-2 text-right">
                            <a
                              href={`#category-${cat.id}`}
                              aria-label={`Lihat detail ${cat.name}`}
                              className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                            >
                              <ChevronRight aria-hidden="true" className="size-4" />
                            </a>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <ul className="mt-4 flex flex-col divide-y divide-border/80 sm:hidden">
                {summary.categories.map((cat, index) => {
                  const status = categoryStatus(cat, t("summary.committed"));
                  return (
                    <li key={cat.id}>
                      <a
                        href={`#category-${cat.id}`}
                        className="flex min-h-16 items-center gap-3 py-3 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span
                          className={`grid size-9 shrink-0 place-items-center rounded-xl ${categoryColor(index).bg} ${categoryColor(index).fg}`}
                        >
                          <CategoryIcon
                            name={iconById.get(cat.id) ?? DEFAULT_ICON}
                            className="size-4"
                          />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="truncate font-semibold text-foreground">
                              {cat.name}
                            </span>
                            <span
                              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.cls}`}
                            >
                              {status.done ? (
                                <Check aria-hidden="true" className="size-3.5" strokeWidth={2} />
                              ) : null}
                              {status.label}
                            </span>
                          </span>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            Dibayar {formatCompactMoney(cat.realized)} dari{" "}
                            {formatCompactMoney(cat.committed)}
                          </span>
                        </span>
                        <ChevronRight
                          aria-hidden="true"
                          className="size-4 shrink-0 text-muted-foreground"
                        />
                      </a>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      </div>

      <p className="flex gap-2 text-sm text-pretty text-muted-foreground">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} />
        {t("summary.note")}
      </p>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
          {t("summary.sectionTitle")}
        </h2>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`${base}/anggaran/amplop-kado`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Amplop &amp; Kado
          </Link>
          <Link
            href={`${base}/anggaran/lanjutan`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Keuangan Lanjutan
          </Link>
        </div>
      </div>

      {editable ? (
        <AddCategoryForm
          weddingId={weddingId}
          existingNames={categories.map((category) => category.name)}
        />
      ) : null}

      <div className="grid items-start gap-5 md:grid-cols-[repeat(auto-fit,minmax(min(26rem,100%),1fr))]">
        {summary.categories.map((category, index) => {
          const headingId = `category-${category.id}`;
          return (
            <section
              key={category.id}
              id={headingId}
              className={`scroll-mt-24 overflow-hidden rounded-3xl border bg-card shadow-card ${
                category.over ? "border-late" : "border-border"
              }`}
              aria-labelledby={`${headingId}-title`}
            >
              <div className="flex items-center justify-between gap-3 border-b border-line-2 px-5 py-4">
                <span className="flex items-center gap-2.5">
                  <span
                    className={`grid size-9 shrink-0 place-items-center rounded-xl ${categoryColor(index).bg} ${categoryColor(index).fg}`}
                  >
                    <CategoryIcon
                      name={iconById.get(category.id) ?? DEFAULT_ICON}
                      className="size-4"
                    />
                  </span>
                  <h3
                    id={`${headingId}-title`}
                    className="font-heading text-2xl leading-none font-normal"
                  >
                    {category.name}
                  </h3>
                </span>
                {category.over ? (
                  <LateLabel>
                    {t("alerts.categoryOver", { amount: formatRupiah(category.overBy) })}
                  </LateLabel>
                ) : null}
              </div>
              <div className="flex flex-col gap-3 px-5 py-4">
                {figures(category, category.name)}

                {category.items.length === 0 ? (
                  <p className="text-muted-foreground">{t("emptyCategory")}</p>
                ) : (
                  <ul className="mt-1 flex flex-col divide-y divide-line-2 border-t border-line-2">
                    {category.items.map((line) => {
                      const item = itemsById.get(line.id)!;
                      return (
                        <li key={item.id} className="flex flex-col gap-2 py-3">
                          <h4 className="font-semibold">{item.name}</h4>
                          {item.pricingMode === "per_pax" ? (
                            <p className="text-xs text-muted-foreground">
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
