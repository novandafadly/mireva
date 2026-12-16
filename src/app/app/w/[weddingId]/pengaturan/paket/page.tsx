import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/features/auth/session";
import { isCheckoutAvailable } from "@/features/billing/actions";
import { CheckoutButton } from "@/features/billing/checkout-form";
import { getPaidPlanPrice, listAddonOptions, listOrders } from "@/features/billing/queries";
import { getWeddingContext } from "@/features/weddings/queries";
import { can } from "@/lib/entitlements";
import { formatRupiah } from "@/lib/money";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("billing");
  return { title: t("title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function BillingPage({
  params,
}: PageProps<"/app/w/[weddingId]/pengaturan/paket">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/pengaturan/paket`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context || context.role !== "owner") notFound();

  const [t, format, available, orders, addons, planPrice] = await Promise.all([
    getTranslations("billing"),
    getFormatter(),
    isCheckoutAvailable(),
    listOrders(weddingId),
    listAddonOptions(),
    getPaidPlanPrice(),
  ]);
  const hasPaidFeatures = can(context.entitlements, "album.enabled");
  const addonName = new Map(addons.map((addon) => [addon.key, addon.name]));

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <Link href={`/app/w/${weddingId}/pengaturan`} className="text-sm text-brand-text">
          {t("back")}
        </Link>
        <h1 className="font-heading text-3xl leading-tight font-extrabold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("lead")}</p>
      </header>

      <section className="flex flex-col gap-3 rounded-2xl border bg-card p-5 shadow-card">
        <h2 className="font-heading text-lg font-extrabold">{t("current")}</h2>
        <p className="font-semibold">{hasPaidFeatures ? t("planPaid") : t("planFree")}</p>
        {!hasPaidFeatures ? (
          available && planPrice ? (
            <>
              <p className="text-sm text-muted-foreground">
                {t("upgradeBody", { price: formatRupiah(planPrice) })}
              </p>
              <CheckoutButton
                weddingId={weddingId}
                kind="plan"
                itemKey="paid"
                label={t("upgradeButton", { price: formatRupiah(planPrice) })}
              />
            </>
          ) : (
            <p className="text-sm text-muted-foreground">{t("notAvailable")}</p>
          )
        ) : null}
      </section>

      {hasPaidFeatures && available ? (
        <section className="flex flex-col gap-3 rounded-2xl border bg-card p-5 shadow-card">
          <h2 className="font-heading text-lg font-extrabold">{t("addons")}</h2>
          <ul className="flex flex-col gap-4">
            {addons.map((addon) => (
              <li key={addon.key} className="flex flex-col gap-1">
                <span className="font-semibold">{addon.name}</span>
                <CheckoutButton
                  weddingId={weddingId}
                  kind="addon"
                  itemKey={addon.key}
                  label={t("buy", { price: formatRupiah(addon.priceIdr) })}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-lg font-extrabold">{t("history")}</h2>
        {orders.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noOrders")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {orders.map((order) => (
              <li
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-3 text-sm"
              >
                <span>
                  {order.kind === "plan"
                    ? t("planOrder")
                    : (addonName.get(order.addonKey ?? "") ?? t("addonOrder"))}{" "}
                  · {formatRupiah(order.amountIdr)}
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-muted-foreground">
                    {format.dateTime(new Date(order.createdAt), { dateStyle: "medium" })}
                  </span>
                  <span className="font-semibold">{t(`status.${order.status}`)}</span>
                  {order.status === "pending" && order.paymentUrl ? (
                    <a href={order.paymentUrl} className={buttonVariants({ variant: "outline" })}>
                      {t("payNow")}
                    </a>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
