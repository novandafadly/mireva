import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { BotanicalFlourish } from "@/components/botanical-flourish";
import { EditorialPageShell } from "@/features/landing/editorial-shell";
import { formatRupiah } from "@/lib/money";
import { createServiceClient } from "@/lib/supabase/service";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pricing");
  return { title: t("title"), description: t("lead") };
}

async function PaidPrice() {
  // Harga dibaca dari database saat request, bukan saat build.
  await connection();
  const t = await getTranslations("pricing");
  const { data } = await createServiceClient()
    .from("plans")
    .select("price_idr")
    .eq("key", "paid")
    .maybeSingle();
  const price = data?.price_idr;
  return (
    <p
      className="font-mono text-4xl font-medium tabular-nums"
      style={{ color: "var(--lp-dark-ink)" }}
    >
      {price ? formatRupiah(price) : t("soon")}
    </p>
  );
}

export default async function PricingPage() {
  const [t, tHome] = await Promise.all([
    getTranslations("pricing"),
    getTranslations("home.pricing"),
  ]);
  const freeFeatures = t.raw("free.features") as string[];
  const paidFeatures = t.raw("paid.features") as string[];

  return (
    <EditorialPageShell>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-5 py-14 md:px-10 md:py-20">
        <header className="max-w-xl">
          <div className="font-mono text-xs" style={{ color: "var(--lp-accent-ink)" }}>
            {tHome("eyebrow")}
          </div>
          <h1
            className="lp-display mt-3 text-[2.25rem] leading-[1.08] font-normal text-balance md:text-[3.25rem]"
            style={{ color: "var(--lp-ink)" }}
          >
            {t("title")}
          </h1>
          <p
            className="mt-4 text-[0.9375rem] leading-relaxed text-pretty md:text-base"
            style={{ color: "var(--lp-ink-2)" }}
          >
            {t("lead")}
          </p>
        </header>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <section className="lp-card flex flex-col rounded-3xl p-7 md:p-8">
            <h2 className="text-sm font-medium" style={{ color: "var(--lp-ink-2)" }}>
              {t("free.name")}
            </h2>
            <p
              className="mt-2 font-mono text-4xl font-medium tabular-nums"
              style={{ color: "var(--lp-ink)" }}
            >
              {t("free.price")}
            </p>
            <p className="mt-1 text-xs" style={{ color: "var(--lp-ink-muted)" }}>
              {tHome("free.caption")}
            </p>
            <ul className="mt-6 flex-1 space-y-3 text-sm" style={{ color: "var(--lp-ink)" }}>
              {freeFeatures.map((feature) => (
                <li key={feature} className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 size-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: "var(--lp-ink-muted)" }}
                  />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/daftar"
              className="lp-btn-secondary mt-8 inline-flex h-11 items-center justify-center text-sm font-medium"
            >
              {tHome("free.cta")}
            </Link>
          </section>

          <section
            className="relative flex flex-col overflow-hidden rounded-3xl p-7 md:p-8"
            style={{
              backgroundColor: "var(--lp-dark-panel)",
              color: "var(--lp-dark-ink)",
              boxShadow: "var(--lp-shadow-frame)",
            }}
          >
            <BotanicalFlourish className="absolute -right-8 -bottom-8 w-52 opacity-80" />
            <div className="relative flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-medium" style={{ color: "var(--lp-dark-ink)" }}>
                {t("paid.name")}
              </h2>
              <span
                className="rounded-full px-3 py-1 text-xs font-semibold"
                style={{
                  backgroundColor: "var(--lp-lime)",
                  color: "var(--lp-lime-ink)",
                }}
              >
                {tHome("paid.badge")}
              </span>
            </div>
            <div className="relative mt-2">
              <Suspense
                fallback={
                  <p
                    className="font-mono text-4xl font-medium tabular-nums"
                    style={{ color: "var(--lp-dark-ink)" }}
                  >
                    …
                  </p>
                }
              >
                <PaidPrice />
              </Suspense>
            </div>
            <p className="relative mt-1 text-xs" style={{ color: "var(--lp-dark-muted)" }}>
              {t("paid.once")}
            </p>
            <ul
              className="relative mt-6 flex-1 space-y-3 text-sm"
              style={{ color: "var(--lp-dark-ink)" }}
            >
              {paidFeatures.map((feature) => (
                <li key={feature} className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 size-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: "var(--lp-lime)" }}
                  />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/daftar"
              className="lp-btn-lime relative mt-8 inline-flex h-11 items-center justify-center text-sm font-semibold"
            >
              {tHome("free.cta")}
            </Link>
          </section>
        </div>

        <p className="max-w-3xl text-xs leading-relaxed" style={{ color: "var(--lp-ink-muted)" }}>
          {t("note")}
        </p>
        <p className="flex flex-wrap gap-5 text-sm">
          <Link
            href="/syarat"
            className="underline underline-offset-4 transition-opacity hover:opacity-70"
            style={{ color: "var(--lp-accent-ink)" }}
          >
            {t("terms")}
          </Link>
          <Link
            href="/privasi"
            className="underline underline-offset-4 transition-opacity hover:opacity-70"
            style={{ color: "var(--lp-accent-ink)" }}
          >
            {t("privacy")}
          </Link>
        </p>
      </main>
    </EditorialPageShell>
  );
}
