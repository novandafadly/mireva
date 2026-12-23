import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getThankYouMessages } from "@/features/album/queries";
import { ThankYouWorkspace } from "@/features/album/thank-you-client";
import { requireUser } from "@/features/auth/session";
import { canEdit, canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("thankYou");
  return { title: t("title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ThankYouPage({
  params,
}: PageProps<"/app/w/[weddingId]/terima-kasih">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/terima-kasih`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const t = await getTranslations("thankYou");
  if (!canView(context, "album")) {
    return <p className="text-muted-foreground">{t("noAccess")}</p>;
  }

  const supabase = await createClient();
  const [items, { data: guests }] = await Promise.all([
    getThankYouMessages(weddingId),
    // RLS guests: kosong bila pengguna tak punya izin tamu.
    supabase.from("guests").select("id, name").eq("wedding_id", weddingId).order("name").limit(500),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-baseline gap-3">
        <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
          {t("title")}
        </h1>
        <span className="hidden h-5 w-px bg-border sm:inline-block" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">{t("lead")}</p>
      </header>
      <ThankYouWorkspace
        weddingId={weddingId}
        items={items}
        guests={guests ?? []}
        editable={canEdit(context, "album")}
      />
    </div>
  );
}
