import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { BrandMark } from "@/features/landing/brand-mark";

export default async function NotFound() {
  const t = await getTranslations("errors.notFound");

  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-xl items-center px-4 py-12">
      <div className="flex w-full flex-col items-start gap-4 rounded-3xl border border-border bg-card p-8 shadow-card">
        <div className="flex items-center gap-3">
          <BrandMark className="size-8 text-foreground" />
          <span className="rounded-full bg-muted px-3 py-1 font-mono text-xs font-semibold text-muted-foreground">
            404
          </span>
        </div>
        <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em]">
          {t("title")}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">{t("body")}</p>
        <div className="mt-1 flex flex-wrap gap-3">
          <Link href="/app" className={buttonVariants()}>
            {t("toApp")}
          </Link>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            {t("toHome")}
          </Link>
        </div>
      </div>
    </main>
  );
}
