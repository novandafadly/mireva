import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";

export default async function NotFound() {
  const t = await getTranslations("errors.notFound");

  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-xl flex-col items-start justify-center gap-4 px-4 py-12">
      <p className="text-sm font-medium text-muted-foreground">404</p>
      <h1 className="font-heading text-3xl leading-tight font-extrabold">{t("title")}</h1>
      <p className="text-muted-foreground">{t("body")}</p>
      <div className="flex flex-wrap gap-3">
        <Link href="/app" className={buttonVariants()}>
          {t("toApp")}
        </Link>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          {t("toHome")}
        </Link>
      </div>
    </main>
  );
}
