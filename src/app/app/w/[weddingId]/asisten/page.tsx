import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { resolveAssistantAccess } from "@/features/assistant/access";
import { AssistantChat } from "@/features/assistant/assistant-client";
import { getLatestThread } from "@/features/assistant/queries";
import { requireUser } from "@/features/auth/session";
import { getWeddingContext } from "@/features/weddings/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("assistant");
  return { title: t("title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AssistantPage({ params }: PageProps<"/app/w/[weddingId]/asisten">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/asisten`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const t = await getTranslations("assistant");
  const access = resolveAssistantAccess(context);
  if (access.state === "noAccess") {
    return <p className="text-muted-foreground">{t("noAccess")}</p>;
  }
  if (access.state === "notIncluded") {
    return (
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
          {t("title")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("notIncluded")}</p>
      </div>
    );
  }

  const thread = await getLatestThread(weddingId);
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-baseline gap-3">
        <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
          {t("title")}
        </h1>
        <span className="hidden h-5 w-px bg-border sm:inline-block" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">{t("lead")}</p>
      </header>
      <AssistantChat weddingId={weddingId} thread={thread} canApply={access.canApply} />
    </div>
  );
}
