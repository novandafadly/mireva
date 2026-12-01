import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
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
async function GuestPersonalSlot({
  weddingId,
  searchParams,
  sessions,
  rsvpDeadline,
  templateKey,
}: {
  weddingId: string;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  sessions: PublicEventSession[];
  rsvpDeadline: string | null;
  templateKey: string;
}) {
  const query = await searchParams;
  const rawTo = typeof query.to === "string" ? query.to : "";
  if (!rawTo) return null;

  const guest = await getPublicGuestByToken(weddingId, rawTo, rsvpDeadline);
  if (!guest) return null;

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
  const [{ slug }, t] = await Promise.all([params, getTranslations("common")]);
  const invitation = await getCachedPublicInvitation(slug);
  if (!invitation) notFound();

  return (
    <InvitationView
      invitation={invitation}
      guestSlot={
        <Suspense fallback={<p className="py-4 text-center text-sm opacity-70">{t("loading")}</p>}>
          <GuestPersonalSlot
            weddingId={invitation.weddingId}
            searchParams={searchParams}
            sessions={invitation.sessions}
            rsvpDeadline={invitation.rsvpDeadline}
            templateKey={invitation.templateKey}
          />
        </Suspense>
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
