import { getCachedPublicInvitation, getPublicGuestByToken } from "@/features/invitation/queries";
import { buildIcs } from "@/invitation/shared/calendar";
import { sessionCalendarEvent } from "@/invitation/shared/session-event";

/** Berkas .ics satu sesi acara untuk "Tambah ke Kalender" (`?sesi=<id>`). */
export async function GET(request: Request, ctx: RouteContext<"/u/[slug]/kalender">) {
  const { slug } = await ctx.params;
  const invitation = await getCachedPublicInvitation(slug);
  if (!invitation) return new Response("Tidak ditemukan", { status: 404 });

  const url = new URL(request.url);
  const sessionId = url.searchParams.get("sesi");
  const rawTo = url.searchParams.get("to") ?? "";
  if (rawTo) {
    const guest = await getPublicGuestByToken(invitation.weddingId, rawTo, invitation.rsvpDeadline);
    if (!guest || !sessionId || !guest.invitedSessionIds.includes(sessionId)) {
      return new Response("Sesi tidak ditemukan", { status: 404 });
    }
  }

  const session = invitation.sessions.find((item) => item.id === sessionId);
  const event = session ? sessionCalendarEvent(invitation.displayName, session) : null;
  if (!event) return new Response("Sesi tidak ditemukan", { status: 404 });

  return new Response(buildIcs(event), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="acara.ics"',
      "Cache-Control": rawTo ? "private, no-store" : "public, max-age=300",
    },
  });
}
