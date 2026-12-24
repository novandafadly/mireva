import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/features/auth/session";
import { CreateWeddingForm } from "@/features/weddings/create-wedding-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("weddings.create");
  return { title: t("title") };
}

export default async function NewWeddingPage({ searchParams }: PageProps<"/app/baru">) {
  const query = await searchParams;
  const rawDate = typeof query.tanggal === "string" ? query.tanggal : "";
  const initialDateStart = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : undefined;
  const nextPath = initialDateStart
    ? `/app/baru?tanggal=${encodeURIComponent(initialDateStart)}`
    : "/app/baru";
  await requireUser(nextPath);
  const t = await getTranslations("weddings.create");
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
          {t("title")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("lead")}</p>
      </header>
      <CreateWeddingForm initialDateStart={initialDateStart} />
    </div>
  );
}
