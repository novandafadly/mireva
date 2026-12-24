import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AttachmentList } from "@/features/attachments/attachment-list";
import { requireUser } from "@/features/auth/session";
import { canEdit, canView } from "@/features/members/access";
import {
  vendorInstagramHref,
  vendorMailHref,
  vendorTelHref,
  vendorWaHref,
  vendorWebsiteHref,
} from "@/features/vendors/contact-links";
import { getVendorDetailData } from "@/features/vendors/queries";
import { canLinkVendorToBudget, type VendorStatus } from "@/features/vendors/schema";
import {
  EditVendorForm,
  LinkOfferToBudgetForm,
  VendorOffersSection,
} from "@/features/vendors/vendor-forms";
import { getWeddingContext } from "@/features/weddings/queries";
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

export default async function VendorDetailPage({
  params,
}: PageProps<"/app/w/[weddingId]/vendor/[vendorId]">) {
  const { weddingId, vendorId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/vendor/${vendorId}`);
  const context =
    UUID.test(weddingId) && UUID.test(vendorId)
      ? await getWeddingContext(weddingId, user.id)
      : null;
  if (!context) notFound();

  const t = await getTranslations("vendors");
  if (!canView(context, "vendors")) {
    return <p className="text-muted-foreground">{t("noAccess")}</p>;
  }

  const canViewBudget = canView(context, "budget");
  const data = await getVendorDetailData(weddingId, vendorId, canViewBudget);
  if (!data) notFound();

  const editable = canEdit(context, "vendors");
  const canLinkBudget = canLinkVendorToBudget(context);
  const categoryName = data.categories.find((cat) => cat.id === data.vendor.categoryId)?.name ?? "";

  const quickLinks = [
    data.vendor.phone
      ? { label: "WhatsApp", href: vendorWaHref(data.vendor.phone), ext: true }
      : null,
    data.vendor.phone
      ? { label: "Telepon", href: vendorTelHref(data.vendor.phone), ext: false }
      : null,
    data.vendor.email
      ? { label: "Email", href: vendorMailHref(data.vendor.email), ext: false }
      : null,
    data.vendor.instagram
      ? { label: "Instagram", href: vendorInstagramHref(data.vendor.instagram), ext: true }
      : null,
    data.vendor.website
      ? { label: "Website", href: vendorWebsiteHref(data.vendor.website), ext: true }
      : null,
  ].filter((item): item is { label: string; href: string; ext: boolean } => Boolean(item?.href));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link
          href={`/app/w/${weddingId}/vendor`}
          className="text-sm font-medium text-brand-text underline underline-offset-4"
        >
          ← {t("backToList")}
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
            {data.vendor.name}
          </h1>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${vendorStatusTone[data.vendor.status]}`}
          >
            {t(`statuses.${data.vendor.status}`)}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          {categoryName}
          {data.vendor.rating !== null
            ? ` · ${t("ratingValue", { rating: data.vendor.rating })}`
            : ""}
          {data.vendor.contactName ? ` · ${data.vendor.contactName}` : ""}
        </p>
        {quickLinks.length > 0 ? (
          <div className="mt-1 flex flex-wrap gap-2">
            {quickLinks.map((item) => (
              <a
                key={item.label}
                href={item.href}
                {...(item.ext ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="inline-flex min-h-9 items-center rounded-full border border-border bg-card px-3.5 text-xs font-semibold text-brand-text shadow-card hover:bg-muted"
              >
                {item.label}
              </a>
            ))}
          </div>
        ) : null}
      </div>

      {editable ? (
        <EditVendorForm weddingId={weddingId} vendor={data.vendor} categories={data.categories} />
      ) : (
        <section className="flex flex-col gap-2 rounded-3xl border border-border bg-card p-6 text-sm shadow-card">
          <h2 className="font-heading text-2xl leading-none font-normal tracking-[-0.015em]">
            {t("form.editTitle")}
          </h2>
          {data.vendor.contactName ? <p>{data.vendor.contactName}</p> : null}
          {data.vendor.phone ? <p>{data.vendor.phone}</p> : null}
          {data.vendor.email ? <p>{data.vendor.email}</p> : null}
          {data.vendor.instagram ? <p>{data.vendor.instagram}</p> : null}
          {data.vendor.website ? <p>{data.vendor.website}</p> : null}
          {data.vendor.notes ? (
            <p className="whitespace-pre-line text-muted-foreground">{data.vendor.notes}</p>
          ) : null}
        </section>
      )}

      <VendorOffersSection
        weddingId={weddingId}
        vendorId={vendorId}
        offers={data.offers}
        canEdit={editable}
      />

      <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card">
        <div className="flex flex-col gap-1">
          <h2 className="font-heading text-2xl leading-none font-normal tracking-[-0.015em]">
            {t("budgetLink.title")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("budgetLink.lead")}</p>
        </div>

        {canLinkBudget ? (
          <LinkOfferToBudgetForm
            weddingId={weddingId}
            vendor={data.vendor}
            offers={data.offers}
            budgetItems={data.budgetItems}
          />
        ) : (
          <p className="text-sm text-muted-foreground">{t("budgetLink.needBothPermissions")}</p>
        )}

        {canViewBudget ? (
          <div className="border-t border-line-2 pt-4">
            <h3 className="text-sm font-semibold">{t("budgetLink.linkedPaymentsTitle")}</h3>
            {data.payments.length === 0 ? (
              <p className="mt-1 text-sm text-muted-foreground">
                {t("budgetLink.noLinkedPayments")}
              </p>
            ) : (
              <ul className="mt-2 flex flex-col gap-2">
                {data.payments.map((payment) => (
                  <li
                    key={payment.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-background px-4 py-3 text-sm"
                  >
                    <div>
                      <span className="font-medium">{payment.label}</span>
                      <span className="ml-2 text-xs text-muted-foreground">
                        {t(`budgetLink.paymentKinds.${payment.kind}`)} ·{" "}
                        {t(`budgetLink.paymentStatuses.${payment.status}`)}
                        {payment.dueDate ? ` · ${payment.dueDate}` : ""}
                      </span>
                    </div>
                    <span className="font-semibold tabular-nums">
                      {formatRupiah(payment.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </section>

      <section className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-6 shadow-card">
        <div className="flex flex-col gap-1">
          <h2 className="font-heading text-2xl leading-none font-normal tracking-[-0.015em]">
            {t("attachments.title")}
          </h2>
          <p className="text-sm text-muted-foreground">{t("attachments.lead")}</p>
        </div>
        <AttachmentList
          weddingId={weddingId}
          entityType="vendor"
          entityId={vendorId}
          entityTitle={data.vendor.name}
          attachments={data.attachments}
          canEdit={editable}
        />
      </section>
    </div>
  );
}
