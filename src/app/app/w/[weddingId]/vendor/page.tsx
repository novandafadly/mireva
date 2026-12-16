import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/features/auth/session";
import { canEdit, canView } from "@/features/members/access";
import { getVendorsListData } from "@/features/vendors/queries";
import { VENDOR_STATUSES, type VendorStatus } from "@/features/vendors/schema";
import { AddVendorForm } from "@/features/vendors/vendor-forms";
import { getWeddingContext } from "@/features/weddings/queries";
import { formatRupiah } from "@/lib/money";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("vendors");
  return { title: t("title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function VendorsPage({
  params,
  searchParams,
}: PageProps<"/app/w/[weddingId]/vendor">) {
  const [{ weddingId }, query] = await Promise.all([params, searchParams]);
  const user = await requireUser(`/app/w/${weddingId}/vendor`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const t = await getTranslations("vendors");
  if (!canView(context, "vendors")) {
    return <p className="text-muted-foreground">{t("noAccess")}</p>;
  }

  const data = await getVendorsListData(weddingId);
  const editable = canEdit(context, "vendors");
  const categoryFilter = typeof query.kategori === "string" ? query.kategori : "";
  const statusFilter =
    typeof query.status === "string" &&
    (VENDOR_STATUSES as readonly string[]).includes(query.status)
      ? (query.status as VendorStatus)
      : "";

  const categoriesById = new Map(data.categories.map((cat) => [cat.id, cat.name]));
  const filtered = data.vendors.filter((vendor) => {
    if (categoryFilter && vendor.categoryId !== categoryFilter) return false;
    if (statusFilter && vendor.status !== statusFilter) return false;
    return true;
  });

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-extrabold">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("lead")}</p>
        </div>
        <Link
          href={`/app/w/${weddingId}/vendor/bandingkan${categoryFilter ? `?kategori=${encodeURIComponent(categoryFilter)}` : ""}`}
          className={buttonVariants({ variant: "outline" })}
        >
          {t("compareLink")}
        </Link>
      </header>

      <form
        method="get"
        aria-label={t("filters.label")}
        className="flex flex-wrap items-end gap-3 rounded-xl border border-line bg-card p-4"
      >
        <div className="flex min-w-44 flex-1 flex-col gap-1">
          <label htmlFor="filter-kategori" className="text-sm font-medium">
            {t("form.category")}
          </label>
          <select
            id="filter-kategori"
            name="kategori"
            defaultValue={categoryFilter}
            className="h-11 rounded-lg border border-input bg-background px-3 text-sm"
          >
            <option value="">{t("filters.allCategories")}</option>
            {data.categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex min-w-40 flex-1 flex-col gap-1">
          <label htmlFor="filter-status" className="text-sm font-medium">
            {t("form.status")}
          </label>
          <select
            id="filter-status"
            name="status"
            defaultValue={statusFilter}
            className="h-11 rounded-lg border border-input bg-background px-3 text-sm"
          >
            <option value="">{t("filters.allStatuses")}</option>
            {VENDOR_STATUSES.map((status) => (
              <option key={status} value={status}>
                {t(`statuses.${status}`)}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className={buttonVariants({ variant: "secondary" })}>
          {t("filters.apply")}
        </button>
      </form>

      {editable ? <AddVendorForm weddingId={weddingId} categories={data.categories} /> : null}

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{t("count", { count: filtered.length })}</span>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-6 text-center text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {filtered.map((vendor) => {
            const offers = data.offersByVendor.get(vendor.id) ?? [];
            const selectedOffer = offers.find((offer) => offer.isSelected);
            const lowestPrice = offers.length > 0 ? Math.min(...offers.map((o) => o.price)) : null;

            return (
              <li
                key={vendor.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-line bg-card p-5"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">
                        {categoriesById.get(vendor.categoryId) ?? ""}
                      </p>
                      <h2 className="font-heading text-lg font-extrabold">
                        <Link
                          href={`/app/w/${weddingId}/vendor/${vendor.id}`}
                          className="underline-offset-4 hover:underline"
                        >
                          {vendor.name}
                        </Link>
                      </h2>
                    </div>
                    <span className="shrink-0 rounded-full border border-line bg-background px-2.5 py-0.5 text-xs font-semibold">
                      {t(`statuses.${vendor.status}`)}
                    </span>
                  </div>

                  {vendor.contactName || vendor.phone ? (
                    <p className="text-sm text-muted-foreground">
                      {[vendor.contactName, vendor.phone].filter(Boolean).join(" · ")}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <span>{t("offersCount", { count: offers.length })}</span>
                    {selectedOffer ? (
                      <span className="font-semibold text-brand-text tabular-nums">
                        {t("selectedOffer")}: {formatRupiah(selectedOffer.price)}
                      </span>
                    ) : lowestPrice !== null ? (
                      <span className="tabular-nums text-muted-foreground">
                        {t("startingFrom", { price: formatRupiah(lowestPrice) })}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-line pt-3 text-xs text-muted-foreground">
                  <span>
                    {vendor.rating !== null
                      ? t("ratingValue", { rating: vendor.rating })
                      : t("unrated")}
                  </span>
                  <Link
                    href={`/app/w/${weddingId}/vendor/${vendor.id}`}
                    className="font-semibold text-brand-text underline underline-offset-4"
                  >
                    {t("form.editTitle")}
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
