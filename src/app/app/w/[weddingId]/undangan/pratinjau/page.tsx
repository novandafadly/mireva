import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/features/auth/session";
import { getOwnerInvitationData } from "@/features/invitation/queries";
import { canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { can } from "@/lib/entitlements";
import { InvitationView } from "@/invitation/invitation-view";
import { getInvitationTemplate, isPremiumTemplate } from "@/invitation/templates";
import { resolvePreviewTemplate } from "@/invitation/templates/preview";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("invitation");
  return { title: t("previewLink") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function InvitationPreviewPage({
  params,
  searchParams,
}: PageProps<"/app/w/[weddingId]/undangan/pratinjau">) {
  const [{ weddingId }, query] = await Promise.all([params, searchParams]);
  const user = await requireUser(`/app/w/${weddingId}/undangan/pratinjau`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const t = await getTranslations("invitation");
  if (!canView(context, "invitation")) {
    return <p className="text-muted-foreground">{t("noAccess")}</p>;
  }

  const data = await getOwnerInvitationData(weddingId);
  if (!data) notFound();

  const preview = resolvePreviewTemplate(query.template, data.templateKey);
  const previewCover = query.cover === "1";
  const locked =
    isPremiumTemplate(preview.key) && !can(data.entitlements, "invitation.premium_templates");
  const basePreviewUrl = `/app/w/${weddingId}/undangan/pratinjau`;
  const makePreviewHref = (opts: { template?: string; cover?: boolean }) => {
    const params = new URLSearchParams();
    if (opts.template) params.set("template", opts.template);
    if (opts.cover) params.set("cover", "1");
    const qs = params.toString();
    return qs ? `${basePreviewUrl}?${qs}` : basePreviewUrl;
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/app/w/${weddingId}/undangan`}
          className="text-sm font-medium text-brand-text underline underline-offset-4"
        >
          ← {t("backToEditor")}
        </Link>
        <Link
          href={makePreviewHref({
            template: preview.isTrial ? preview.key : undefined,
            cover: !previewCover,
          })}
          className="text-sm font-medium text-brand-text underline underline-offset-4"
        >
          {previewCover ? t("preview.hideCover") : t("preview.testCover")}
        </Link>
      </div>
      {preview.isTrial ? (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4 text-sm"
        >
          <p>
            {t("preview.trialNotice", {
              template: getInvitationTemplate(preview.key).name,
            })}
          </p>
          <div className="flex flex-wrap gap-4">
            {locked ? (
              <Link
                href={`/app/w/${weddingId}/pengaturan/paket`}
                className="font-medium text-brand-text underline underline-offset-4"
              >
                {t("preview.upgrade")}
              </Link>
            ) : (
              <Link
                href={`/app/w/${weddingId}/undangan`}
                className="font-medium text-brand-text underline underline-offset-4"
              >
                {t("preview.useInEditor")}
              </Link>
            )}
            <Link
              href={makePreviewHref({ cover: previewCover })}
              className="font-medium underline underline-offset-4"
            >
              {t("preview.backToSaved")}
            </Link>
          </div>
        </div>
      ) : null}
      <div className="overflow-hidden rounded-2xl border border-border">
        <InvitationView
          isPreview
          previewCover={previewCover}
          guestName={previewCover ? t("preview.sampleGuestName") : null}
          invitation={{
            weddingId: data.weddingId,
            slug: data.slug,
            displayName: data.displayName,
            partnerAName: data.partnerAName,
            partnerBName: data.partnerBName,
            dateStart: data.dateStart,
            timezone: data.timezone,
            templateKey: preview.key,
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
