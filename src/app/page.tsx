import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";

export default async function HomePage() {
  const t = await getTranslations("home");
  return (
    <main className="flex flex-1 flex-col justify-center bg-shell px-6 py-16 text-shell-foreground">
      <div className="mx-auto flex w-full max-w-xl flex-col gap-3">
        <h1 className="font-heading text-5xl font-bold tracking-tight">
          {t("title", { brand: brand.name })}
        </h1>
        <p className="text-lg leading-relaxed">{t("lead")}</p>
        <p className="text-sm opacity-80">{t("status")}</p>
      </div>
    </main>
  );
}
