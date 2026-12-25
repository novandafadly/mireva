import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getCachedPublicInvitation,
  getPublicGuestByToken,
  type PublicEventSession,
} from "@/features/invitation/queries";
import { brand } from "@/config/brand";
import { buildShareMetadata } from "@/invitation/share-metadata";
import { GuestEssentials } from "@/invitation/guest-essentials";
import { InvitationView } from "@/invitation/invitation-view";
import { MissingGuestLinkNotice } from "@/invitation/missing-guest-link";
import { PublicGuestRsvpSlot } from "@/invitation/rsvp-client";
import { invitationForGuest } from "@/invitation/guest-sessions";
import { getInvitationTemplate } from "@/invitation/templates";
import { applyThemeOverride } from "@/invitation/templates/theme";

export async function generateMetadata({ params }: PageProps<"/u/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const invitation = await getCachedPublicInvitation(slug);
  if (!invitation) return { title: "Undangan", robots: { index: false, follow: false } };
  return buildShareMetadata(invitation, process.env.NEXT_PUBLIC_SITE_URL ?? null, brand.name);
}

/**
 * Slot personal tamu: hanya dirender saat `?to=<invite_token>` valid.
 * Tanpa `?to=`, halaman tidak menampilkan form RSVP maupun QR.
 */
function GuestPersonalSlot({
  guest,
  weddingName,
  sessions,
  template,
}: {
  guest: NonNullable<Awaited<ReturnType<typeof getPublicGuestByToken>>>;
  weddingName: string;
  sessions: PublicEventSession[];
  template: ReturnType<typeof getInvitationTemplate>;
}) {
  return (
    <PublicGuestRsvpSlot
      guest={guest}
      weddingName={weddingName}
      sessions={sessions}
      deadlinePassed={guest.deadlinePassed}
      template={template}
    />
  );
}

async function PublicInvitationContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const invitation = await getCachedPublicInvitation(slug);
  if (!invitation) notFound();

  // Tamu dicari sekali di sini: namanya dipakai cover pembuka, datanya dipakai form RSVP.
  const rawTo = typeof query.to === "string" ? query.to : "";
  const guest = rawTo
    ? await getPublicGuestByToken(invitation.weddingId, rawTo, invitation.rsvpDeadline)
    : null;

  const template = applyThemeOverride(
    getInvitationTemplate(invitation.templateKey),
    invitation.theme,
  );

  const viewInvitation = invitationForGuest(invitation, guest ? guest.invitedSessionIds : null);

  return (
    <InvitationView
      invitation={viewInvitation}
      guestName={guest?.name ?? null}
      guestSlot={
        <>
          {guest ? (
            <GuestPersonalSlot
              guest={guest}
              weddingName={invitation.displayName}
              sessions={viewInvitation.sessions}
              template={template}
            />
          ) : (
            <MissingGuestLinkNotice invalid={rawTo !== ""} template={template} />
          )}
          <GuestEssentials
            invitation={viewInvitation}
            inviteToken={guest ? rawTo : null}
            invitedSessionIds={guest ? guest.invitedSessionIds : null}
            template={template}
          />
        </>
      }
    />
  );
}

export default function PublicInvitationPage({ params, searchParams }: PageProps<"/u/[slug]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <PublicInvitationContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
