import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { BotanicalFlourish } from "@/components/botanical-flourish";
import { ProgressBar } from "@/components/progress-bar";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/features/auth/session";
import { AddonCheckoutRow } from "@/features/billing/addon-checkout-row";
import { isCheckoutAvailable } from "@/features/billing/actions";
import { CheckoutButton } from "@/features/billing/checkout-form";
import {
  getBillingUsage,
  getPaidPlanPrice,
  listAddonOptions,
  listOrders,
} from "@/features/billing/queries";
import { CancelOrderButton } from "@/features/billing/cancel-order-button";
import { RefreshStatusButton } from "@/features/billing/refresh-status-button";
import { getWeddingContext } from "@/features/weddings/queries";
import { can, limit } from "@/lib/entitlements";
import { formatRupiah } from "@/lib/money";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("billing");
  return { title: t("title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PLAN_COMPARISON = [
  ["Kuota tamu", "100 tamu", "500 tamu"],
  ["Sesi acara", "2 sesi", "4 sesi"],
  ["Template undangan", "2 gratis", "6 template (+ 4 premium)"],
  ["Penanda (watermark) platform", "Ada", "Tanpa penanda"],
  ["Keuangan lanjutan & laporan PDF", "—", "Termasuk"],
  ["Check-in Hari H + kru QR offline", "—", "Termasuk"],
  ["Album bersama tamu", "—", "500 foto / 2 GB"],
  ["Asisten AI & Pemindai Struk", "—", "Termasuk kuota bulanan"],
] as const;

export default async function BillingPage({
  params,
}: PageProps<"/app/w/[weddingId]/pengaturan/paket">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/pengaturan/paket`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context || context.role !== "owner") notFound();

  const [t, format, available, orders, addons, planPrice, usage] = await Promise.all([
    getTranslations("billing"),
    getFormatter(),
    isCheckoutAvailable(),
    listOrders(weddingId),
    listAddonOptions(),
    getPaidPlanPrice(),
    getBillingUsage(weddingId),
  ]);
  const hasPaidFeatures = can(context.entitlements, "album.enabled");
  const addonName = new Map(addons.map((addon) => [addon.key, addon.name]));
  const buyTemplate = String(t.raw("buy"));

  const meters = [
    {
      label: "Tamu undangan",
      used: usage.guests,
      max: limit(context.entitlements, "guests.max"),
      unit: "tamu",
    },
    {
      label: "Sesi acara",
      used: usage.sessions,
      max: limit(context.entitlements, "sessions.max"),
      unit: "sesi",
    },
    {
      label: "Kolaborator & pemilik",
      used: usage.members,
      max: limit(context.entitlements, "members.max"),
      unit: "akun",
    },
    {
      label: "Foto album bersama",
      used: usage.albumPhotos,
      max: limit(context.entitlements, "album.max_photos"),
      unit: "foto",
    },
    {
      label: "Penyimpanan album",
      used: usage.albumStorageMb,
      max: limit(context.entitlements, "album.max_storage_mb"),
      unit: "MB",
    },
    {
      label: `Token AI (${usage.monthWib} WIB)`,
      used: usage.aiTokensUsed,
      max: limit(context.entitlements, "ai.monthly_tokens"),
      unit: "token",
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <Link
          href={`/app/w/${weddingId}/pengaturan`}
          className="text-sm font-medium text-brand-text underline underline-offset-4"
        >
          {t("back")}
        </Link>
        <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
          {t("title")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("lead")}</p>
      </header>

      <section className="relative flex flex-col gap-3 overflow-hidden rounded-3xl bg-nav p-6 text-nav-text shadow-card md:p-7">
        <BotanicalFlourish className="absolute -right-8 -bottom-6 h-44 w-60 text-nav-label/60" />
        <div className="relative flex flex-col gap-3">
          <h2 className="text-xs font-medium text-nav-label">{t("current")}</h2>
          <p className="font-heading text-3xl leading-none font-normal text-white md:text-4xl">
            {hasPaidFeatures ? t("planPaid") : t("planFree")}
          </p>
          {!hasPaidFeatures ? (
            available && planPrice ? (
              <>
                <p className="max-w-xl text-sm text-nav-label">
                  {t("upgradeBody", { price: formatRupiah(planPrice) })}
                </p>
                <div className="pt-1">
                  <CheckoutButton
                    weddingId={weddingId}
                    kind="plan"
                    itemKey="paid"
                    label={t("upgradeButton", { price: formatRupiah(planPrice) })}
                    variant="lime"
                  />
                </div>
              </>
            ) : (
              <p className="text-sm text-nav-label">{t("notAvailable")}</p>
            )
          ) : null}
        </div>
      </section>

      <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card">
        <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
          Pemakaian &amp; Kuota
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {meters.map((meter) => {
            const pct =
              meter.max > 0 ? Math.min(100, Math.round((meter.used * 100) / meter.max)) : 0;
            return (
              <li
                key={meter.label}
                className="flex flex-col gap-2 rounded-2xl border border-border bg-background p-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <span className="font-medium text-foreground">{meter.label}</span>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {meter.used.toLocaleString("id-ID")} /{" "}
                    {meter.max > 0
                      ? `${meter.max.toLocaleString("id-ID")} ${meter.unit}`
                      : "Tidak termasuk"}
                  </span>
                </div>
                <ProgressBar percent={pct} label={`Pemakaian ${meter.label} ${pct}%`} />
              </li>
            );
          })}
        </ul>
      </section>

      <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card">
        <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
          Perbandingan Paket
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-120 border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs font-semibold text-muted-foreground">
                <th className="py-2.5 pr-4">Fitur</th>
                <th className="px-4 py-2.5">Gratis</th>
                <th className="py-2.5 pl-4 text-brand-text">Paket Lengkap</th>
              </tr>
            </thead>
            <tbody>
              {PLAN_COMPARISON.map(([feature, freeVal, paidVal]) => (
                <tr key={feature} className="border-b border-line-2 last:border-b-0">
                  <th scope="row" className="py-2.5 pr-4 font-medium text-foreground">
                    {feature}
                  </th>
                  <td className="px-4 py-2.5 text-muted-foreground">{freeVal}</td>
                  <td className="py-2.5 pl-4 font-medium text-foreground">{paidVal}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {hasPaidFeatures && available ? (
        <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card">
          <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
            {t("addons")}
          </h2>
          <ul className="flex flex-col gap-3">
            {addons.map((addon) => (
              <AddonCheckoutRow
                key={addon.key}
                weddingId={weddingId}
                addon={addon}
                buyLabelTemplate={buyTemplate}
              />
            ))}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-4">
        <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
          {t("history")}
        </h2>
        {orders.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noOrders")}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {orders.map((order) => (
              <li
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card p-5 text-sm shadow-card"
              >
                <span className="font-medium tabular-nums">
                  {order.kind === "plan"
                    ? t("planOrder")
                    : `${addonName.get(order.addonKey ?? "") ?? t("addonOrder")}${order.quantity > 1 ? ` (${order.quantity}×)` : ""}`}{" "}
                  · {formatRupiah(order.amountIdr)}
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-muted-foreground">
                    {format.dateTime(new Date(order.createdAt), { dateStyle: "medium" })}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      order.status === "paid"
                        ? "bg-ok-wash text-ok"
                        : order.status === "pending"
                          ? "bg-soon-wash text-soon"
                          : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {t(`status.${order.status}`)}
                  </span>
                  {order.status === "pending" ? (
                    <>
                      {order.paymentUrl ? (
                        <a
                          href={order.paymentUrl}
                          className={buttonVariants({ variant: "outline", size: "sm" })}
                        >
                          {t("payNow")}
                        </a>
                      ) : null}
                      <RefreshStatusButton />
                      <CancelOrderButton weddingId={weddingId} orderId={order.id} />
                    </>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        )}
        {orders.some((order) => order.status === "pending") ? (
          <p className="text-xs text-muted-foreground">
            Kamu bisa membatalkan tagihan yang menunggu pembayaran, atau membiarkannya kedaluwarsa
            otomatis.
          </p>
        ) : null}
      </section>
    </div>
  );
}
