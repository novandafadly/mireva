import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AlbumModeration } from "@/features/album/album-client";
import { getAlbumPhotos } from "@/features/album/queries";
import { requireUser } from "@/features/auth/session";
import { canEdit, canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { can } from "@/lib/entitlements";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("album");
  return { title: t("title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AlbumPage({ params }: PageProps<"/app/w/[weddingId]/album">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/album`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const t = await getTranslations("album");
  if (!canView(context, "album")) {
    return <p className="text-muted-foreground">{t("noAccess")}</p>;
  }

  const supabase = await createClient();
  const [photos, { data: invitation }] = await Promise.all([
    getAlbumPhotos(weddingId),
    supabase.from("invitations").select("slug, status").eq("wedding_id", weddingId).maybeSingle(),
  ]);
  const enabled = can(context.entitlements, "album.enabled");
  const publicPath =
    invitation?.status === "published" ? `/u/${String(invitation.slug).toLowerCase()}/album` : null;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-baseline gap-3">
        <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
          {t("title")}
        </h1>
        <span className="hidden h-5 w-px bg-border sm:inline-block" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">{t("lead")}</p>
      </header>
      {!enabled ? (
        <p className="rounded-2xl bg-soon-wash px-4 py-3 text-sm font-semibold text-soon">
          {t("notEnabled")}
        </p>
      ) : null}
      {publicPath ? (
        <p className="rounded-2xl border border-border bg-card px-4 py-3 text-sm shadow-card">
          {t("shareLink")}:{" "}
          <code className="rounded-full bg-muted px-2.5 py-0.5 font-mono text-xs">
            {publicPath}
          </code>
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">{t("needsPublished")}</p>
      )}
      <AlbumModeration weddingId={weddingId} photos={photos} editable={canEdit(context, "album")} />
    </div>
  );
}
