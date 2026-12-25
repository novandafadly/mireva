import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { resolveAssistantAccess } from "@/features/assistant/access";
import { AssistantChat } from "@/features/assistant/assistant-client";
import { getLatestThread } from "@/features/assistant/queries";
import { requireUser } from "@/features/auth/session";
import { getWeddingContext } from "@/features/weddings/queries";
import { isAiAvailable } from "@/lib/ai/availability";
import { currentWibMonth } from "@/lib/ai/receipt";
import { limit } from "@/lib/entitlements";
import { createClient } from "@/lib/supabase/server";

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
  if (!isAiAvailable()) {
    return (
      <div className="flex flex-col items-start gap-3">
        <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
          {t("title")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("unavailable")}</p>
      </div>
    );
  }
  const access = resolveAssistantAccess(context);
  if (access.state === "noAccess") {
    return <p className="text-muted-foreground">{t("noAccess")}</p>;
  }
  if (access.state === "notIncluded") {
    return (
      <div className="flex flex-col items-start gap-3">
        <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
          {t("title")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("notIncluded")}</p>
        <Link
          href={`/app/w/${weddingId}/pengaturan/paket`}
          className={buttonVariants({ variant: "default" })}
        >
          Lihat Paket &amp; Kuota
        </Link>
      </div>
    );
  }

  const supabase = await createClient();
  const [thread, usageRes] = await Promise.all([
    getLatestThread(weddingId),
    supabase
      .from("ai_usage")
      .select("tokens_used")
      .eq("wedding_id", weddingId)
      .eq("month_wib", currentWibMonth()),
  ]);
  const usedThisMonth = (usageRes.data ?? []).reduce(
    (sum, row) => sum + Number(row.tokens_used ?? 0),
    0,
  );
  const monthlyQuota = limit(context.entitlements, "ai.monthly_tokens");

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-baseline gap-3">
        <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
          {t("title")}
        </h1>
        <span className="hidden h-5 w-px bg-border sm:inline-block" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">{t("lead")}</p>
      </header>
      <AssistantChat
        weddingId={weddingId}
        thread={thread}
        canApply={access.canApply}
        monthlyQuota={monthlyQuota}
        usedThisMonth={usedThisMonth}
        isDemoMode={!process.env.ANTHROPIC_API_KEY?.trim()}
      />
    </div>
  );
}
