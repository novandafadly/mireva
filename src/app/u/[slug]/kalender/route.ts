import { getCachedPublicInvitation } from "@/features/invitation/queries";
import { buildIcs } from "@/invitation/shared/calendar";
import { sessionCalendarEvent } from "@/invitation/shared/session-event";

/** Berkas .ics satu sesi acara untuk "Tambah ke Kalender" (`?sesi=<id>`). */
export async function GET(request: Request, ctx: RouteContext<"/u/[slug]/kalender">) {
  const { slug } = await ctx.params;
  const invitation = await getCachedPublicInvitation(slug);
  if (!invitation) return new Response("Tidak ditemukan", { status: 404 });

  const sessionId = new URL(request.url).searchParams.get("sesi");
  const session = invitation.sessions.find((item) => item.id === sessionId);
  const event = session ? sessionCalendarEvent(invitation.displayName, session) : null;
  if (!event) return new Response("Sesi tidak ditemukan", { status: 404 });

  return new Response(buildIcs(event), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="acara.ics"',
      "Cache-Control": "public, max-age=300",
    },
  });
}
