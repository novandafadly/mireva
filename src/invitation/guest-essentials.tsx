import type { CSSProperties } from "react";
import { getTranslations } from "next-intl/server";
import type { PublicInvitationData } from "@/features/invitation/queries";
import { buildGoogleCalendarUrl } from "./shared/calendar";
import { sessionCalendarEvent } from "./shared/session-event";
import type { InvitationTemplate } from "./templates";
import "./shared/shared.css";

/**
 * Tautan esensial tamu yang menyatu dengan token warna template (termasuk override moodboard):
 * tambah ke kalender per sesi, wishlist kado, dan album bersama.
 */
export async function GuestEssentials({
  invitation,
  inviteToken,
  invitedSessionIds = null,
  template,
}: {
  invitation: PublicInvitationData;
  inviteToken: string | null;
  invitedSessionIds?: string[] | null;
  template: InvitationTemplate;
}) {
  const t = await getTranslations("publicInvitation");
  const query = inviteToken ? `?to=${encodeURIComponent(inviteToken)}` : "";
  const calQuery = inviteToken ? `&to=${encodeURIComponent(inviteToken)}` : "";
  const base = `/u/${invitation.slug}`;
  const invitedSet = invitedSessionIds ? new Set(invitedSessionIds) : null;

  const calendarItems = invitation.sessions.flatMap((session) => {
    if (invitedSet && !invitedSet.has(session.id)) return [];
    const event = sessionCalendarEvent(invitation.displayName, session);
    return event ? [{ session, event }] : [];
  });

  const style = {
    "--iv-ess-card": template.cardBg,
    "--iv-ess-ink": template.textPrimary,
    "--iv-ess-muted": template.textMuted,
    "--iv-ess-border": template.border,
    "--iv-ess-accent": template.accent,
    "--iv-ess-soft": template.accentSoft,
  } as CSSProperties;

  return (
    <nav aria-label={t("essentials.label")} className="iv-essentials" style={style}>
      {calendarItems.length > 0 ? (
        <section className="iv-essentials-section">
          <h2 className="iv-essentials-title">{t("essentials.calendarTitle")}</h2>
          <ul className="iv-essentials-sessions">
            {calendarItems.map(({ session, event }) => (
              <li key={session.id} className="iv-essentials-session">
                <span className="iv-essentials-session-name">{session.name}</span>
                <div className="iv-essentials-actions">
                  <a
                    href={buildGoogleCalendarUrl(event)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="iv-essentials-pill"
                  >
                    {t("essentials.googleCalendar")}
                  </a>
                  <a
                    href={`${base}/kalender?sesi=${encodeURIComponent(session.id)}${calQuery}`}
                    className="iv-essentials-pill"
                  >
                    {t("essentials.icsFile")}
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <ul className="iv-essentials-links">
        <li>
          <a href={`${base}/kado${query}`} className="iv-essentials-pill iv-essentials-pill--soft">
            {t("essentials.registry")}
          </a>
        </li>
        <li>
          <a href={`${base}/album${query}`} className="iv-essentials-pill iv-essentials-pill--soft">
            {t("essentials.album")}
          </a>
        </li>
      </ul>
    </nav>
  );
}
