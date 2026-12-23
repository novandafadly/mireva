import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { fieldClass } from "@/components/form-styles";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/features/auth/session";
import { canView } from "@/features/members/access";
import { getVendorsListData } from "@/features/vendors/queries";
import { getWeddingContext } from "@/features/weddings/queries";
import { formatRupiah } from "@/lib/money";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("vendors");
  return { title: t("compare.title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function CompareVendorsPage({
  params,
  searchParams,
}: PageProps<"/app/w/[weddingId]/vendor/bandingkan">) {
  const [{ weddingId }, query] = await Promise.all([params, searchParams]);
  const user = await requireUser(`/app/w/${weddingId}/vendor/bandingkan`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const t = await getTranslations("vendors");
  if (!canView(context, "vendors")) {
    return <p className="text-muted-foreground">{t("noAccess")}</p>;
  }

  const data = await getVendorsListData(weddingId);
  const categoryFilter = typeof query.kategori === "string" ? query.kategori : "";
  const categoriesById = new Map(data.categories.map((cat) => [cat.id, cat.name]));
  const vendors = categoryFilter
    ? data.vendors.filter((vendor) => vendor.categoryId === categoryFilter)
    : data.vendors;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link
          href={`/app/w/${weddingId}/vendor`}
          className="text-sm font-medium text-brand-text underline underline-offset-4"
        >
          ← {t("backToList")}
        </Link>
        <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
          {t("compare.title")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("compare.lead")}</p>
      </div>

      <form
        method="get"
        aria-label={t("filters.label")}
        className="flex flex-wrap items-end gap-3 rounded-3xl border border-border bg-card p-5 shadow-card"
      >
        <div className="flex min-w-48 flex-1 flex-col gap-1">
          <label htmlFor="compare-kategori" className="text-sm font-medium">
            {t("form.category")}
          </label>
          <select
            id="compare-kategori"
            name="kategori"
            defaultValue={categoryFilter}
            className={`${fieldClass} h-12`}
          >
            <option value="">{t("filters.allCategories")}</option>
            {data.categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className={buttonVariants({ variant: "secondary" })}>
          {t("filters.apply")}
        </button>
      </form>

      {vendors.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-border bg-card/60 p-8 text-center text-muted-foreground">
          {t("compare.empty")}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-border bg-card shadow-card">
          <table className="w-full min-w-160 border-collapse text-left text-sm">
            <thead className="bg-nav text-nav-text">
              <tr className="text-xs font-semibold">
                <th className="px-4 py-3.5">{t("compare.vendorColumn")}</th>
                <th className="px-4 py-3.5">{t("compare.statusColumn")}</th>
                <th className="px-4 py-3.5">{t("compare.ratingColumn")}</th>
                <th className="px-4 py-3.5">{t("compare.packageColumn")}</th>
                <th className="px-4 py-3.5">{t("compare.priceColumn")}</th>
                <th className="px-4 py-3.5">{t("compare.inclusionsColumn")}</th>
              </tr>
            </thead>
            <tbody>
              {vendors.flatMap((vendor) => {
                const offers = data.offersByVendor.get(vendor.id) ?? [];
                if (offers.length === 0) {
                  return [
                    <tr key={vendor.id} className="border-b border-line-2 last:border-b-0">
                      <td className="px-4 py-3.5 align-top">
                        <Link
                          href={`/app/w/${weddingId}/vendor/${vendor.id}`}
                          className="font-semibold text-brand-text underline-offset-4 hover:underline"
                        >
                          {vendor.name}
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          {categoriesById.get(vendor.categoryId) ?? ""}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top">{t(`statuses.${vendor.status}`)}</td>
                      <td className="px-4 py-3.5 align-top">
                        {vendor.rating !== null
                          ? t("ratingValue", { rating: vendor.rating })
                          : t("unrated")}
                      </td>
                      <td colSpan={3} className="px-4 py-3.5 align-top text-muted-foreground">
                        {t("compare.noOffer")}
                      </td>
                    </tr>,
                  ];
                }
                return offers.map((offer, index) => (
                  <tr key={offer.id} className="border-b border-line-2 last:border-b-0">
                    <td className="px-4 py-3.5 align-top">
                      {index === 0 ? (
                        <>
                          <Link
                            href={`/app/w/${weddingId}/vendor/${vendor.id}`}
                            className="font-semibold text-brand-text underline-offset-4 hover:underline"
                          >
                            {vendor.name}
                          </Link>
                          <div className="text-xs text-muted-foreground">
                            {categoriesById.get(vendor.categoryId) ?? ""}
                          </div>
                        </>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      {index === 0 ? t(`statuses.${vendor.status}`) : null}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      {index === 0
                        ? vendor.rating !== null
                          ? t("ratingValue", { rating: vendor.rating })
                          : t("unrated")
                        : null}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-medium">{offer.packageName}</div>
                      {offer.isSelected ? (
                        <span className="mt-1 inline-block rounded-full bg-lime px-2.5 py-0.5 text-xs font-semibold text-foreground">
                          {t("selectedOffer")}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5 align-top font-semibold whitespace-nowrap tabular-nums">
                      {formatRupiah(offer.price)}
                    </td>
                    <td className="px-4 py-3.5 align-top whitespace-pre-line text-muted-foreground">
                      {offer.inclusions || "—"}
                    </td>
                  </tr>
                ));
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
