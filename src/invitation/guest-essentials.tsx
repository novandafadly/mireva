import { getTranslations } from "next-intl/server";
import type { PublicInvitationData } from "@/features/invitation/queries";
import { buildGoogleCalendarUrl } from "./shared/calendar";
import { sessionCalendarEvent } from "./shared/session-event";

/**
 * Tautan esensial tamu yang tidak bergantung template: tambah ke kalender per sesi, wishlist
 * kado, dan album. Hanya struktur dan tautan; gaya mengikuti teks dan tautan biasa.
 */
export async function GuestEssentials({
  invitation,
  inviteToken,
}: {
  invitation: PublicInvitationData;
  inviteToken: string | null;
}) {
  const t = await getTranslations("publicInvitation");
  const query = inviteToken ? `?to=${encodeURIComponent(inviteToken)}` : "";
  const base = `/u/${invitation.slug}`;

  const calendarItems = invitation.sessions.flatMap((session) => {
    const event = sessionCalendarEvent(invitation.displayName, session);
    return event ? [{ session, event }] : [];
  });

  return (
    <nav aria-label={t("essentials.label")} className="mx-auto flex max-w-xl flex-col gap-4 p-4">
      {calendarItems.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-base font-semibold">{t("essentials.calendarTitle")}</h2>
          <ul className="flex flex-col gap-2">
            {calendarItems.map(({ session, event }) => (
              <li key={session.id} className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="text-sm">{session.name}</span>
                <a
                  href={buildGoogleCalendarUrl(event)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium underline underline-offset-4"
                >
                  {t("essentials.googleCalendar")}
                </a>
                <a
                  href={`${base}/kalender?sesi=${encodeURIComponent(session.id)}`}
                  className="text-sm font-medium underline underline-offset-4"
                >
                  {t("essentials.icsFile")}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <ul className="flex flex-wrap gap-x-6 gap-y-2">
        <li>
          <a
            href={`${base}/kado${query}`}
            className="text-sm font-medium underline underline-offset-4"
          >
            {t("essentials.registry")}
          </a>
        </li>
        <li>
          <a href={`${base}/album`} className="text-sm font-medium underline underline-offset-4">
            {t("essentials.album")}
          </a>
        </li>
      </ul>
    </nav>
  );
}
