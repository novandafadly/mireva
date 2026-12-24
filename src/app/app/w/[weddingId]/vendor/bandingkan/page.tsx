import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { fieldClass } from "@/components/form-styles";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/features/auth/session";
import { canView } from "@/features/members/access";
import { vendorInstagramHref, vendorTelHref, vendorWaHref } from "@/features/vendors/contact-links";
import { getVendorsListData } from "@/features/vendors/queries";
import type { VendorStatus } from "@/features/vendors/schema";
import { getWeddingContext } from "@/features/weddings/queries";
import { formatRupiah } from "@/lib/money";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("vendors");
  return { title: t("compare.title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const vendorStatusTone: Record<VendorStatus, string> = {
  survey: "bg-muted text-muted-foreground",
  negotiation: "bg-soon-wash text-soon",
  dp: "bg-komitmen-wash text-komitmen",
  paid: "bg-ok-wash text-ok",
  cancelled: "bg-late-wash text-late",
};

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
        {categoryFilter ? (
          <Link
            href={`/app/w/${weddingId}/vendor/bandingkan`}
            className={buttonVariants({ variant: "ghost" })}
          >
            Reset
          </Link>
        ) : null}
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
                <th className="sticky left-0 z-10 w-40 min-w-36 bg-nav px-4 py-3.5 align-top">
                  Aspek
                </th>
                {vendors.map((vendor) => (
                  <th key={vendor.id} className="min-w-56 border-l border-nav-text/15 px-4 py-3.5">
                    <Link
                      href={`/app/w/${weddingId}/vendor/${vendor.id}`}
                      className="text-sm font-semibold text-white underline-offset-4 hover:underline"
                    >
                      {vendor.name}
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-line-2">
                <th
                  scope="row"
                  className="sticky left-0 z-10 bg-card px-4 py-3.5 align-top text-xs font-semibold text-muted-foreground"
                >
                  {t("form.category")}
                </th>
                {vendors.map((vendor) => (
                  <td
                    key={vendor.id}
                    className="border-l border-line-2 px-4 py-3.5 align-top text-foreground"
                  >
                    {categoriesById.get(vendor.categoryId) ?? "—"}
                  </td>
                ))}
              </tr>
              <tr className="border-b border-line-2">
                <th
                  scope="row"
                  className="sticky left-0 z-10 bg-card px-4 py-3.5 align-top text-xs font-semibold text-muted-foreground"
                >
                  {t("compare.statusColumn")}
                </th>
                {vendors.map((vendor) => (
                  <td key={vendor.id} className="border-l border-line-2 px-4 py-3.5 align-top">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${vendorStatusTone[vendor.status]}`}
                    >
                      {t(`statuses.${vendor.status}`)}
                    </span>
                  </td>
                ))}
              </tr>
              <tr className="border-b border-line-2">
                <th
                  scope="row"
                  className="sticky left-0 z-10 bg-card px-4 py-3.5 align-top text-xs font-semibold text-muted-foreground"
                >
                  {t("compare.ratingColumn")}
                </th>
                {vendors.map((vendor) => (
                  <td key={vendor.id} className="border-l border-line-2 px-4 py-3.5 align-top">
                    {vendor.rating !== null
                      ? t("ratingValue", { rating: vendor.rating })
                      : t("unrated")}
                  </td>
                ))}
              </tr>
              <tr className="border-b border-line-2">
                <th
                  scope="row"
                  className="sticky left-0 z-10 bg-card px-4 py-3.5 align-top text-xs font-semibold text-muted-foreground"
                >
                  {t("selectedOffer")}
                </th>
                {vendors.map((vendor) => {
                  const offers = data.offersByVendor.get(vendor.id) ?? [];
                  const selected = offers.find((offer) => offer.isSelected);
                  const lowestPrice =
                    offers.length > 0 ? Math.min(...offers.map((offer) => offer.price)) : null;
                  return (
                    <td key={vendor.id} className="border-l border-line-2 px-4 py-3.5 align-top">
                      {selected ? (
                        <div className="flex flex-col gap-1">
                          <span className="inline-flex w-fit rounded-full bg-lime px-2.5 py-0.5 text-xs font-semibold text-foreground">
                            {selected.packageName}
                          </span>
                          <span className="font-semibold tabular-nums">
                            {formatRupiah(selected.price)}
                          </span>
                        </div>
                      ) : lowestPrice !== null ? (
                        <span className="text-muted-foreground tabular-nums">
                          {t("startingFrom", { price: formatRupiah(lowestPrice) })}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">{t("compare.noOffer")}</span>
                      )}
                    </td>
                  );
                })}
              </tr>
              <tr className="border-b border-line-2">
                <th
                  scope="row"
                  className="sticky left-0 z-10 bg-card px-4 py-3.5 align-top text-xs font-semibold text-muted-foreground"
                >
                  {t("compare.inclusionsColumn")}
                </th>
                {vendors.map((vendor) => {
                  const offers = data.offersByVendor.get(vendor.id) ?? [];
                  return (
                    <td key={vendor.id} className="border-l border-line-2 px-4 py-3.5 align-top">
                      {offers.length === 0 ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        <ul className="flex flex-col gap-3">
                          {offers.map((offer) => (
                            <li key={offer.id} className="flex flex-col gap-0.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-medium">{offer.packageName}</span>
                                <span className="text-xs font-semibold text-brand-text tabular-nums">
                                  {formatRupiah(offer.price)}
                                </span>
                              </div>
                              <p className="text-xs whitespace-pre-line text-muted-foreground">
                                {offer.inclusions || "—"}
                              </p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <th
                  scope="row"
                  className="sticky left-0 z-10 bg-card px-4 py-3.5 align-top text-xs font-semibold text-muted-foreground"
                >
                  Kontak
                </th>
                {vendors.map((vendor) => {
                  const waHref = vendor.phone ? vendorWaHref(vendor.phone) : null;
                  const telHref = vendor.phone ? vendorTelHref(vendor.phone) : null;
                  const igHref = vendor.instagram ? vendorInstagramHref(vendor.instagram) : null;
                  return (
                    <td key={vendor.id} className="border-l border-line-2 px-4 py-3.5 align-top">
                      <div className="flex flex-col gap-1.5">
                        {vendor.contactName || vendor.phone ? (
                          <span className="text-xs text-muted-foreground">
                            {[vendor.contactName, vendor.phone].filter(Boolean).join(" · ")}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                        <div className="flex flex-wrap gap-1.5">
                          {waHref ? (
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-xs font-semibold text-brand-text hover:bg-muted"
                            >
                              WhatsApp
                            </a>
                          ) : null}
                          {telHref ? (
                            <a
                              href={telHref}
                              className="rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-xs font-semibold text-foreground hover:bg-muted"
                            >
                              Telepon
                            </a>
                          ) : null}
                          {igHref ? (
                            <a
                              href={igHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-xs font-semibold text-foreground hover:bg-muted"
                            >
                              Instagram
                            </a>
                          ) : null}
                        </div>
                      </div>
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
