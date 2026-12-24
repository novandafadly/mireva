import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BotanicalFlourish } from "@/components/botanical-flourish";
import { fieldClass } from "@/components/form-styles";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/features/auth/session";
import { canEdit, canView } from "@/features/members/access";
import { getVendorsListData } from "@/features/vendors/queries";
import { VENDOR_STATUSES, type VendorStatus } from "@/features/vendors/schema";
import { AddVendorForm } from "@/features/vendors/vendor-forms";
import { getWeddingContext } from "@/features/weddings/queries";
import { vendorTelHref, vendorWaHref } from "@/features/vendors/contact-links";
import { formatRupiah } from "@/lib/money";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("vendors");
  return { title: t("title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const vendorStatusTone: Record<VendorStatus, string> = {
  survey: "bg-muted text-muted-foreground",
  negotiation: "bg-soon-wash text-soon",
  dp: "bg-komitmen-wash text-komitmen",
  paid: "bg-ok-wash text-ok",
  cancelled: "bg-late-wash text-late",
};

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
  const searchQuery = typeof query.q === "string" ? query.q.trim() : "";
  const normalizedSearch = searchQuery.toLowerCase();
  const categoryFilter = typeof query.kategori === "string" ? query.kategori : "";
  const statusFilter =
    typeof query.status === "string" &&
    (VENDOR_STATUSES as readonly string[]).includes(query.status)
      ? (query.status as VendorStatus)
      : "";
  const hasFilters = Boolean(searchQuery || categoryFilter || statusFilter);

  const categoriesById = new Map(data.categories.map((cat) => [cat.id, cat.name]));
  const filtered = data.vendors.filter((vendor) => {
    if (categoryFilter && vendor.categoryId !== categoryFilter) return false;
    if (statusFilter && vendor.status !== statusFilter) return false;
    if (normalizedSearch) {
      const categoryName = categoriesById.get(vendor.categoryId) ?? "";
      const haystack = [
        vendor.name,
        vendor.contactName,
        vendor.phone,
        vendor.email,
        vendor.instagram,
        categoryName,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(normalizedSearch)) return false;
    }
    return true;
  });

  const paidCount = data.vendors.filter((v) => v.status === "paid").length;
  const activeCount = data.vendors.filter(
    (v) => v.status === "dp" || v.status === "negotiation",
  ).length;
  const selectedTotal = data.vendors.reduce((sum, vendor) => {
    const selected = (data.offersByVendor.get(vendor.id) ?? []).find((offer) => offer.isSelected);
    return sum + (selected?.price ?? 0);
  }, 0);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
            {t("title")}
          </h1>
          <span className="hidden h-5 w-px bg-border sm:inline-block" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">{t("lead")}</p>
        </div>
        <Link
          href={`/app/w/${weddingId}/vendor/bandingkan${categoryFilter ? `?kategori=${encodeURIComponent(categoryFilter)}` : ""}`}
          className={buttonVariants({ variant: "outline" })}
        >
          {t("compareLink")}
        </Link>
      </header>

      <section
        aria-label={t("title")}
        className="relative overflow-hidden rounded-3xl bg-nav p-6 text-nav-text shadow-card md:p-7"
      >
        <BotanicalFlourish className="absolute -right-8 -bottom-6 h-44 w-60 text-nav-label/60" />
        <dl className="relative grid grid-cols-2 gap-6 lg:grid-cols-4 lg:gap-0">
          <div className="lg:pr-6">
            <dt className="text-xs text-nav-label">{t("title")}</dt>
            <dd className="mt-1 text-2xl leading-none font-bold text-white tabular-nums md:text-3xl">
              {data.vendors.length}
            </dd>
          </div>
          <div className="lg:border-l lg:border-nav-text/15 lg:px-6">
            <dt className="text-xs text-nav-label">
              {t("statuses.negotiation")} / {t("statuses.dp")}
            </dt>
            <dd className="mt-1 text-2xl leading-none font-bold text-white tabular-nums md:text-3xl">
              {activeCount}
            </dd>
          </div>
          <div className="lg:border-l lg:border-nav-text/15 lg:px-6">
            <dt className="text-xs text-nav-label">{t("statuses.paid")}</dt>
            <dd className="mt-1 text-2xl leading-none font-bold text-white tabular-nums md:text-3xl">
              {paidCount}
            </dd>
          </div>
          <div className="lg:border-l lg:border-nav-text/15 lg:pl-6">
            <dt className="text-xs text-nav-label">{t("selectedOffer")}</dt>
            <dd className="mt-1 text-xl leading-tight font-bold text-lime tabular-nums md:text-2xl">
              {formatRupiah(selectedTotal)}
            </dd>
          </div>
        </dl>
      </section>

      <form
        method="get"
        aria-label={t("filters.label")}
        className="flex flex-wrap items-end gap-3 rounded-3xl border border-border bg-card p-5 shadow-card"
      >
        <div className="flex min-w-48 flex-1 flex-col gap-1">
          <label htmlFor="filter-q" className="text-sm font-medium">
            Cari vendor
          </label>
          <input
            id="filter-q"
            name="q"
            type="search"
            defaultValue={searchQuery}
            placeholder="Nama, kontak, nomor, atau kategori…"
            className={`${fieldClass} h-12`}
          />
        </div>
        <div className="flex min-w-44 flex-1 flex-col gap-1">
          <label htmlFor="filter-kategori" className="text-sm font-medium">
            {t("form.category")}
          </label>
          <select
            id="filter-kategori"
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
        <div className="flex min-w-40 flex-1 flex-col gap-1">
          <label htmlFor="filter-status" className="text-sm font-medium">
            {t("form.status")}
          </label>
          <select
            id="filter-status"
            name="status"
            defaultValue={statusFilter}
            className={`${fieldClass} h-12`}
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
        {hasFilters ? (
          <Link
            href={`/app/w/${weddingId}/vendor`}
            className={buttonVariants({ variant: "ghost" })}
          >
            Reset
          </Link>
        ) : null}
      </form>

      {editable ? <AddVendorForm weddingId={weddingId} categories={data.categories} /> : null}

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{t("count", { count: filtered.length })}</span>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-border bg-card/60 p-8 text-center text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {filtered.map((vendor) => {
            const offers = data.offersByVendor.get(vendor.id) ?? [];
            const selectedOffer = offers.find((offer) => offer.isSelected);
            const lowestPrice = offers.length > 0 ? Math.min(...offers.map((o) => o.price)) : null;
            const waHref = vendor.phone ? vendorWaHref(vendor.phone) : null;
            const telHref = vendor.phone ? vendorTelHref(vendor.phone) : null;

            return (
              <li
                key={vendor.id}
                className="flex flex-col justify-between gap-3 rounded-3xl border border-border bg-card p-6 shadow-card"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">
                        {categoriesById.get(vendor.categoryId) ?? ""}
                      </p>
                      <h2 className="mt-1 font-heading text-2xl leading-tight font-normal tracking-[-0.015em]">
                        <Link
                          href={`/app/w/${weddingId}/vendor/${vendor.id}`}
                          className="underline-offset-4 hover:underline"
                        >
                          {vendor.name}
                        </Link>
                      </h2>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${vendorStatusTone[vendor.status]}`}
                    >
                      {t(`statuses.${vendor.status}`)}
                    </span>
                  </div>

                  {vendor.contactName || vendor.phone ? (
                    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                      <span>{[vendor.contactName, vendor.phone].filter(Boolean).join(" · ")}</span>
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
                    </div>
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

                <div className="flex items-center justify-between border-t border-line-2 pt-3 text-xs text-muted-foreground">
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
