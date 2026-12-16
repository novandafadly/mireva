import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("legal.terms");
  return { title: t("title") };
}

export default async function TermsPage() {
  const t = await getTranslations("legal.terms");
  const sections = [
    { title: t("sections.scope.title"), body: t("sections.scope.body", { brand: brand.name }) },
    { title: t("sections.account.title"), body: t("sections.account.body") },
    { title: t("sections.content.title"), body: t("sections.content.body") },
    {
      title: t("sections.payments.title"),
      body: t("sections.payments.body", { brand: brand.name }),
    },
    {
      title: t("sections.liability.title"),
      body: t("sections.liability.body", { brand: brand.name }),
    },
  ];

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
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-12 md:px-8">
        <header className="flex flex-col gap-2">
          <h1 className="font-heading text-3xl leading-tight font-extrabold">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("updated")}</p>
          <p className="text-muted-foreground">{t("lead", { brand: brand.name })}</p>
        </header>
        <div className="flex flex-col gap-6">
          {sections.map((section) => (
            <section key={section.title} className="flex flex-col gap-2">
              <h2 className="font-heading text-xl leading-snug font-extrabold">{section.title}</h2>
              <p className="leading-relaxed text-muted-foreground">{section.body}</p>
            </section>
          ))}
        </div>
      </main>
    </>
  );
}
