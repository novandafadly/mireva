import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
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
  return <p className="text-3xl font-semibold">{price ? formatRupiah(price) : t("soon")}</p>;
}

export default async function PricingPage() {
  const t = await getTranslations("pricing");
  const freeFeatures = t.raw("free.features") as string[];
  const paidFeatures = t.raw("paid.features") as string[];

  return (
    <>
      <header className="flex h-16 items-center justify-between bg-nav px-4 md:px-10">
        <Link
          href="/"
          className="font-heading text-[1.375rem] leading-none font-extrabold text-white"
        >
          {brand.name}
        </Link>
        <Link href="/masuk" className="flex min-h-11 items-center px-3 font-semibold text-white">
          {t("signIn")}
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-4 py-12 md:px-8">
        <header className="flex flex-col gap-2">
          <h1 className="font-heading text-3xl leading-tight font-extrabold">{t("title")}</h1>
          <p className="text-muted-foreground">{t("lead")}</p>
        </header>
        <div className="grid gap-4 md:grid-cols-2">
          <section className="flex flex-col gap-3 rounded-2xl border bg-card p-6 shadow-card">
            <h2 className="font-heading text-xl font-extrabold">{t("free.name")}</h2>
            <p className="text-3xl font-semibold">{t("free.price")}</p>
            <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
              {freeFeatures.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
          </section>
          <section className="flex flex-col gap-3 rounded-2xl border-2 border-primary bg-card p-6 shadow-card">
            <h2 className="font-heading text-xl font-extrabold">{t("paid.name")}</h2>
            <Suspense fallback={<p className="text-3xl font-semibold">…</p>}>
              <PaidPrice />
            </Suspense>
            <p className="text-sm text-muted-foreground">{t("paid.once")}</p>
            <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
              {paidFeatures.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
          </section>
        </div>
        <p className="text-sm text-muted-foreground">{t("note")}</p>
        <p className="flex gap-4 text-sm">
          <Link href="/syarat" className="text-brand-text underline">
            {t("terms")}
          </Link>
          <Link href="/privasi" className="text-brand-text underline">
            {t("privacy")}
          </Link>
        </p>
      </main>
    </>
  );
}
