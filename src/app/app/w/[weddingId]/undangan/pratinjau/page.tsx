import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/features/auth/session";
import { getOwnerInvitationData } from "@/features/invitation/queries";
import { canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { InvitationView } from "@/invitation/invitation-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("invitation");
  return { title: t("previewLink") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function InvitationPreviewPage({
  params,
}: PageProps<"/app/w/[weddingId]/undangan/pratinjau">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/undangan/pratinjau`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const t = await getTranslations("invitation");
  if (!canView(context, "invitation")) {
    return <p className="text-muted-foreground">{t("noAccess")}</p>;
  }

  const data = await getOwnerInvitationData(weddingId);
  if (!data) notFound();

  return (
    <div className="flex flex-col gap-4">
      <Link
        href={`/app/w/${weddingId}/undangan`}
        className="text-sm font-medium text-brand-text underline underline-offset-4"
      >
        ← {t("backToEditor")}
      </Link>
      <div className="overflow-hidden rounded-2xl border border-line">
        <InvitationView
          isPreview
          invitation={{
            weddingId: data.weddingId,
            slug: data.slug,
            displayName: data.displayName,
            partnerAName: data.partnerAName,
            partnerBName: data.partnerBName,
            dateStart: data.dateStart,
            timezone: data.timezone,
            templateKey: data.templateKey,
            status: data.status,
            theme: data.theme,
            rsvpDeadline: data.rsvpDeadline,
            sections: data.sections,
            sessions: data.sessions,
            messages: data.messages.filter((m) => !m.isHidden),
            rsvpStats: null,
            entitlements: data.entitlements,
          }}
        />
      </div>
    </div>
  );
}
