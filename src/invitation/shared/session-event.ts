import type { PublicEventSession } from "@/features/invitation/queries";
import type { CalendarEvent } from "./calendar";

/** Sesi tanpa jam mulai tidak bisa dimasukkan ke kalender. */
export function sessionCalendarEvent(
  displayName: string,
  session: PublicEventSession,
): CalendarEvent | null {
  if (!session.startsAt || Number.isNaN(new Date(session.startsAt).getTime())) return null;
  const place = [session.venueName, session.venueAddress].filter(Boolean).join(", ");
  return {
    uid: `${session.id}@undangan`,
    title: `${session.name}: ${displayName}`,
    startsAt: session.startsAt,
    endsAt: session.endsAt,
    location: place,
  };
}
