import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getCachedPublicInvitation,
  getPublicGuestByToken,
  type PublicEventSession,
} from "@/features/invitation/queries";
import { InvitationView } from "@/invitation/invitation-view";
import { PublicGuestRsvpSlot } from "@/invitation/rsvp-client";
import { getInvitationTemplate } from "@/invitation/templates";

export async function generateMetadata({ params }: PageProps<"/u/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const invitation = await getCachedPublicInvitation(slug);
  if (!invitation) return { title: "Undangan", robots: { index: false, follow: false } };
  return {
    title: invitation.displayName,
    robots: { index: false, follow: false },
  };
}

/**
 * Slot personal tamu: hanya dirender saat `?to=<invite_token>` valid.
 * Tanpa `?to=`, halaman tidak menampilkan form RSVP maupun QR.
 */
function GuestPersonalSlot({
  guest,
  sessions,
  templateKey,
}: {
  guest: NonNullable<Awaited<ReturnType<typeof getPublicGuestByToken>>>;
  sessions: PublicEventSession[];
  templateKey: string;
}) {
  return (
    <PublicGuestRsvpSlot
      guest={guest}
      sessions={sessions}
      deadlinePassed={guest.deadlinePassed}
      template={getInvitationTemplate(templateKey)}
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

  return (
    <InvitationView
      invitation={invitation}
      guestName={guest?.name ?? null}
      guestSlot={
        guest ? (
          <GuestPersonalSlot
            guest={guest}
            sessions={invitation.sessions}
            templateKey={invitation.templateKey}
          />
        ) : null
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
