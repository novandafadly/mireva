import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/features/auth/session";
import { getOwnerInvitationData } from "@/features/invitation/queries";
import { StudioWorkspace } from "@/features/invitation/studio-workspace";
import { canEdit, canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { listAvailableCatalogAudioKeys } from "@/invitation/catalog-audio.server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("invitation");
  return { title: t("title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function InvitationPage({ params }: PageProps<"/app/w/[weddingId]/undangan">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/undangan`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const t = await getTranslations("invitation");
  if (!canView(context, "invitation")) {
    return <p className="text-muted-foreground">{t("noAccess")}</p>;
  }

  const data = await getOwnerInvitationData(weddingId);
  if (!data) notFound();

  const editable = canEdit(context, "invitation");

  return (
    <StudioWorkspace
      data={data}
      canEdit={editable}
      availableCatalogTracks={listAvailableCatalogAudioKeys()}
    />
  );
}
