import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import type { PublicInvitationData } from "@/features/invitation/queries";
import { visibleSections } from "@/features/invitation/schema";
import { formatClock, instantToLocalInput } from "@/lib/dates";
import { hasWatermark } from "@/lib/entitlements";
import { BotaniView } from "./botani/botani-view";
import { InvitationMusicToggle } from "./music-player";
import { getInvitationTemplate, type InvitationTemplate } from "./templates";
import { applyThemeOverride } from "./templates/theme";

function Ornament({ template }: { template: InvitationTemplate }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 20"
      className="mx-auto h-5 w-28"
      fill="none"
      stroke={template.accent}
      strokeWidth={1.25}
    >
      <line x1="4" y1="10" x2="46" y2="10" strokeOpacity={0.45} />
      <circle cx="60" cy="10" r="4.5" />
      <circle cx="60" cy="10" r="1.5" fill={template.accent} />
      <line x1="74" y1="10" x2="116" y2="10" strokeOpacity={0.45} />
    </svg>
  );
}

/**
 * Renderer undangan publik & pratinjau untuk seluruh 5 template orisinal.
 * Slot tamu personal disisipkan lewat `guestSlot` (di dalam `<Suspense>`).
 */
export async function InvitationView({
  invitation,
  guestSlot,
  guestName = null,
  isPreview = false,
}: {
  invitation: PublicInvitationData;
  guestSlot?: ReactNode;
  /** Nama tamu dari `?to=` untuk cover pembuka (hanya dipakai template yang punya cover). */
  guestName?: string | null;
  isPreview?: boolean;
}) {
  const t = await getTranslations("publicInvitation");
  const template = applyThemeOverride(
    getInvitationTemplate(invitation.templateKey),
    invitation.theme,
  );
  if (template.key === "daun-botani") {
    return (
      <BotaniView
        invitation={invitation}
        template={template}
        guestName={guestName}
        guestSlot={guestSlot}
        isPreview={isPreview}
      />
    );
  }
  const showWatermark = hasWatermark(invitation.entitlements);

  const musicSection = invitation.sections.find(
    (section) => section.type === "music" && section.visible,
  );
  const trackKey =
    musicSection && musicSection.type === "music" ? musicSection.data.trackKey : "none";

  const Container = isPreview ? "div" : "main";

  return (
    <div
      style={{ backgroundColor: template.pageBg, color: template.textPrimary }}
      className="min-h-dvh px-4 py-10 sm:px-6"
    >
      <Container className="mx-auto flex max-w-2xl flex-col gap-8">
        {isPreview ? (
          <p
            style={{ backgroundColor: template.accentSoft, color: template.accent }}
            className="rounded-xl px-4 py-2.5 text-center text-xs font-semibold"
          >
            {t("previewBanner")}
          </p>
        ) : null}

        {visibleSections(invitation.sections)
          .filter((section) => section.type !== "music")
          .map((section) => {
            if (section.type === "hero") {
              return (
                <header
                  key={section.id}
                  style={{ backgroundColor: template.cardBg, borderColor: template.border }}
                  className="flex flex-col items-center gap-4 rounded-2xl border p-8 text-center shadow-xs"
                >
                  <p
                    style={{ color: template.accent }}
                    className="text-xs font-semibold uppercase tracking-[0.2em]"
                  >
                    {t("weddingOf")}
                  </p>
                  <h1 className={`${template.fontClass} text-4xl font-semibold text-balance`}>
                    {section.data.headline || invitation.displayName}
                  </h1>
                  {invitation.dateStart ? (
                    <p style={{ color: template.textMuted }} className="text-sm font-medium">
                      {invitation.dateStart}
                    </p>
                  ) : null}
                  <Ornament template={template} />
                  {section.data.subheadline ? (
                    <p
                      style={{ color: template.textMuted }}
                      className="max-w-lg text-sm leading-relaxed"
                    >
                      {section.data.subheadline}
                    </p>
                  ) : null}
                  {section.data.coverImageUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={section.data.coverImageUrl}
                      alt={section.data.headline || invitation.displayName}
                      className="mt-2 max-h-96 w-full rounded-xl object-cover"
                    />
                  ) : null}
                </header>
              );
            }

            if (section.type === "couple") {
              return (
                <section
                  key={section.id}
                  style={{ backgroundColor: template.cardBg, borderColor: template.border }}
                  className="flex flex-col gap-5 rounded-2xl border p-6 text-center shadow-xs"
                >
                  {section.data.quote ? (
                    <blockquote
                      style={{ color: template.textMuted }}
                      className="text-sm italic leading-relaxed"
                    >
                      “{section.data.quote}”
                    </blockquote>
                  ) : null}
                  <div className="grid gap-6 sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                      <h2 className={`${template.fontClass} text-2xl font-semibold`}>
                        {section.data.partnerAFullName || invitation.partnerAName}
                      </h2>
                      {section.data.partnerAParents ? (
                        <p style={{ color: template.textMuted }} className="text-xs">
                          {section.data.partnerAParents}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-col gap-1">
                      <h2 className={`${template.fontClass} text-2xl font-semibold`}>
                        {section.data.partnerBFullName || invitation.partnerBName}
                      </h2>
                      {section.data.partnerBParents ? (
                        <p style={{ color: template.textMuted }} className="text-xs">
                          {section.data.partnerBParents}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </section>
              );
            }

            if (section.type === "story" && section.data.body) {
              return (
                <section
                  key={section.id}
                  style={{ backgroundColor: template.cardBg, borderColor: template.border }}
                  className="flex flex-col gap-3 rounded-2xl border p-6 shadow-xs"
                >
                  <h2 className={`${template.fontClass} text-center text-2xl font-semibold`}>
                    {section.data.title}
                  </h2>
                  <p
                    style={{ color: template.textMuted }}
                    className="text-sm leading-relaxed whitespace-pre-line"
                  >
                    {section.data.body}
                  </p>
                </section>
              );
            }

            if (section.type === "schedule") {
              return (
                <section
                  key={section.id}
                  style={{ backgroundColor: template.cardBg, borderColor: template.border }}
                  className="flex flex-col gap-4 rounded-2xl border p-6 shadow-xs"
                >
                  <div className="text-center">
                    <h2 className={`${template.fontClass} text-2xl font-semibold`}>
                      {section.data.title}
                    </h2>
                    {section.data.intro ? (
                      <p style={{ color: template.textMuted }} className="mt-1 text-sm">
                        {section.data.intro}
                      </p>
                    ) : null}
                  </div>
                  <ul className="flex flex-col gap-3">
                    {invitation.sessions.map((session) => {
                      const datePart = session.startsAt
                        ? instantToLocalInput(session.startsAt, invitation.timezone).slice(0, 10)
                        : null;
                      const startClock = session.startsAt
                        ? formatClock(session.startsAt, invitation.timezone)
                        : null;
                      const endClock = session.endsAt
                        ? formatClock(session.endsAt, invitation.timezone)
                        : null;
                      return (
                        <li
                          key={session.id}
                          style={{ borderColor: template.border }}
                          className="flex flex-col gap-1 rounded-xl border p-4"
                        >
                          <h3 className="font-semibold">{session.name}</h3>
                          {datePart || startClock ? (
                            <p style={{ color: template.accent }} className="text-sm font-medium">
                              {[
                                datePart,
                                startClock && endClock ? `${startClock} – ${endClock}` : startClock,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          ) : null}
                          {session.venueName ? (
                            <p className="text-sm font-medium">{session.venueName}</p>
                          ) : null}
                          {session.venueAddress ? (
                            <p style={{ color: template.textMuted }} className="text-xs">
                              {session.venueAddress}
                            </p>
                          ) : null}
                          {session.mapsUrl ? (
                            <a
                              href={session.mapsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ color: template.accent }}
                              className="mt-1 inline-block text-xs font-semibold underline underline-offset-4"
                            >
                              {t("openMaps")}
                            </a>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            }

            if (section.type === "gallery" && section.data.imageUrls.length > 0) {
              return (
                <section
                  key={section.id}
                  style={{ backgroundColor: template.cardBg, borderColor: template.border }}
                  className="flex flex-col gap-4 rounded-2xl border p-6 shadow-xs"
                >
                  <h2 className={`${template.fontClass} text-center text-2xl font-semibold`}>
                    {section.data.title}
                  </h2>
                  <div className="grid grid-cols-2 gap-3">
                    {section.data.imageUrls.map((url, idx) => (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        key={`${url}-${idx}`}
                        src={url}
                        alt={`${section.data.title} ${idx + 1}`}
                        loading="lazy"
                        className="aspect-4/3 w-full rounded-xl object-cover"
                      />
                    ))}
                  </div>
                </section>
              );
            }

            if (
              section.type === "envelope" &&
              (section.data.bankAccounts.length > 0 || section.data.qrisImageUrl)
            ) {
              return (
                <section
                  key={section.id}
                  style={{ backgroundColor: template.cardBg, borderColor: template.border }}
                  className="flex flex-col gap-4 rounded-2xl border p-6 shadow-xs"
                >
                  <div className="text-center">
                    <h2 className={`${template.fontClass} text-2xl font-semibold`}>
                      {section.data.title}
                    </h2>
                    {section.data.note ? (
                      <p style={{ color: template.textMuted }} className="mt-1 text-sm">
                        {section.data.note}
                      </p>
                    ) : null}
                  </div>
                  {section.data.bankAccounts.length > 0 ? (
                    <ul className="flex flex-col gap-3">
                      {section.data.bankAccounts.map((acc, idx) => (
                        <li
                          key={`${acc.bankName}-${idx}`}
                          style={{
                            borderColor: template.border,
                            backgroundColor: template.accentSoft,
                          }}
                          className="rounded-xl border p-4 text-center"
                        >
                          <p className="text-xs font-semibold uppercase tracking-wider">
                            {acc.bankName}
                          </p>
                          <p className="mt-1 font-mono text-lg font-semibold tracking-wide">
                            {acc.accountNumber}
                          </p>
                          <p style={{ color: template.textMuted }} className="text-xs">
                            a.n. {acc.accountHolder}
                          </p>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {section.data.qrisImageUrl ? (
                    <div className="flex justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={section.data.qrisImageUrl}
                        alt="QRIS"
                        loading="lazy"
                        className="max-h-64 rounded-xl border bg-white p-2"
                      />
                    </div>
                  ) : null}
                </section>
              );
            }

            if (section.type === "messages") {
              return (
                <section
                  key={section.id}
                  style={{ backgroundColor: template.cardBg, borderColor: template.border }}
                  className="flex flex-col gap-4 rounded-2xl border p-6 shadow-xs"
                >
                  <h2 className={`${template.fontClass} text-center text-2xl font-semibold`}>
                    {section.data.title}
                  </h2>
                  {invitation.messages.length === 0 ? (
                    <p style={{ color: template.textMuted }} className="text-center text-sm">
                      {t("noMessages")}
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-3">
                      {invitation.messages.map((msg) => (
                        <li
                          key={msg.id}
                          style={{ borderColor: template.border }}
                          className="rounded-xl border p-4"
                        >
                          <p className="text-sm font-semibold">{msg.displayName}</p>
                          <p
                            style={{ color: template.textMuted }}
                            className="mt-1 text-sm whitespace-pre-line"
                          >
                            {msg.message}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            }

            return null;
          })}

        {guestSlot}

        {showWatermark ? (
          <footer style={{ color: template.textMuted }} className="pt-4 text-center text-xs">
            {t("watermark", { brand: brand.name })}
          </footer>
        ) : null}
      </Container>

      {trackKey !== "none" ? (
        <InvitationMusicToggle
          trackKey={trackKey}
          accent={template.accent}
          playLabel={t("musicPlay")}
          muteLabel={t("musicMute")}
        />
      ) : null}
    </div>
  );
}
