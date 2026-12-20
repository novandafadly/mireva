import type { CSSProperties, ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import { formatClock } from "@/lib/dates";
import { hasWatermark } from "@/lib/entitlements";
import { splitQuoteLines } from "../shared/arabic";
import { Countdown } from "../shared/countdown";
import { GateContent, GateCover, GateOpenButton, InvitationGate } from "../shared/gate";
import { GiftToggle } from "../shared/gift";
import { Guestbook } from "../shared/guestbook";
import { LightboxGroup, LightboxTrigger } from "../shared/lightbox";
import {
  dateParts,
  firstSessionStart,
  formatLongDate,
  galleryColumns,
  initialOf,
  musicTrackOf,
  orderedSections,
} from "../shared/prepare";
import type { TemplateViewProps } from "../shared/types";
import { sinemaArabic, sinemaBody, sinemaDisplay, sinemaMono } from "./fonts";
import { SinemaSessionTabs } from "./session-tabs";
import "./sinema.css";

function Portrait({
  initial,
  name,
  photoUrl,
  alt,
}: {
  initial: string;
  name: string;
  photoUrl: string;
  alt: string;
}) {
  if (!photoUrl) {
    return (
      <div className="sh-portrait-empty" aria-hidden="true">
        <span className="sh-display sh-portrait-initial">{initial}</span>
        <span className="sh-kicker">{name.split(" ")[0] ?? ""}</span>
      </div>
    );
  }
  return (
    /* eslint-disable-next-line @next/next/no-img-element -- URL foto mempelai dinamis dari storage atau tautan manual */
    <img src={photoUrl} alt={alt} width={480} height={640} loading="lazy" className="sh-portrait" />
  );
}

/**
 * Sinema Hangat (D-041): undangan malam intim bernuansa film editorial modern.
 * Seluruh data, urutan blok editor, tema kustom, dan alur RSVP tetap mengikuti kontrak bersama.
 */
async function SinemaHangatView({
  invitation,
  template,
  guestName,
  guestSlot,
  isPreview,
  previewCover = false,
}: TemplateViewProps) {
  const t = await getTranslations("publicInvitation");
  const showWatermark = hasWatermark(invitation.entitlements);
  const trackKey = musicTrackOf(invitation.sections);
  const dateLabel = formatLongDate(invitation.dateStart, invitation.timezone);
  const countdownTarget = firstSessionStart(invitation.sessions);

  const heroSection = invitation.sections.find((s) => s.type === "hero");
  const coverImageUrl =
    heroSection && heroSection.type === "hero" ? heroSection.data.coverImageUrl : "";

  const style = {
    "--sh-bg": template.pageBg,
    "--sh-card": template.cardBg,
    "--sh-ink": template.textPrimary,
    "--sh-muted": template.textMuted,
    "--sh-accent": template.accent,
    "--sh-soft": template.accentSoft,
    "--sh-line": template.border,
  } as CSSProperties;

  const sections = orderedSections(invitation.sections);
  const messagesIndex = sections.findIndex((section) => section.type === "messages");
  const stats = invitation.rsvpStats;
  const hasStats = stats !== null && stats.attendingGuests + stats.declinedGuests > 0;
  const names = `${invitation.partnerAName} & ${invitation.partnerBName}`;

  const nodes: ReactNode[] = [];
  if (!sections.some((section) => section.type === "hero")) {
    nodes.push(
      <h1 key="title" className="sr-only">
        {names}
      </h1>,
    );
  }

  sections.forEach((section, index) => {
    if (index === messagesIndex && guestSlot) {
      nodes.push(
        <section key="rsvp" className="sh-section sh-rsvp">
          {guestSlot}
        </section>,
      );
    }

    if (section.type === "hero") {
      nodes.push(
        <header
          key={section.id}
          className={`sh-hero ${section.data.coverImageUrl ? "" : "sh-hero-plain"}`}
        >
          {section.data.coverImageUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- URL foto sampul dinamis dari storage atau tautan manual */}
              <img
                src={section.data.coverImageUrl}
                alt=""
                width={1200}
                height={1600}
                fetchPriority="high"
                className="sh-cover-media"
              />
              <div className="sh-cover-scrim" aria-hidden="true" />
            </>
          ) : (
            <div className="sh-cover-fallback" aria-hidden="true" />
          )}
          <div className="sh-hero-inner">
            {!section.data.coverImageUrl ? (
              <div className="sh-hero-monogram sh-display" aria-hidden="true">
                {initialOf(invitation.partnerAName)}&amp;{initialOf(invitation.partnerBName)}
              </div>
            ) : null}
            <p className="sh-kicker">{dateLabel ?? t("weddingOf")}</p>
            <h1 className="sh-display sh-hero-title">{section.data.headline || names}</h1>
            {section.data.subheadline ? (
              <p className="sh-hero-sub">{section.data.subheadline}</p>
            ) : null}
          </div>
        </header>,
      );

      if (countdownTarget) {
        nodes.push(
          <section key="countdown" aria-label={t("countdownTitle")} className="sh-count-band">
            <Countdown
              targetIso={countdownTarget}
              labels={{
                days: t("countdownDays"),
                hours: t("countdownHours"),
                minutes: t("countdownMinutes"),
                seconds: t("countdownSeconds"),
                done: t("countdownDone"),
              }}
            />
          </section>,
        );
      }
    }

    if (section.type === "couple") {
      const quoteLines = splitQuoteLines(section.data.quote);
      nodes.push(
        <section key={section.id} className="sh-section">
          {quoteLines.length > 0 ? (
            <div className="sh-card sh-quote" style={{ marginBottom: "1.75rem" }}>
              {quoteLines.map((line, lineIdx) =>
                line.isArabic ? (
                  <p key={lineIdx} className="sh-quote-ar" lang="ar" dir="rtl">
                    {line.text}
                  </p>
                ) : (
                  <p key={lineIdx} className="sh-quote-latin">
                    {line.text}
                  </p>
                ),
              )}
            </div>
          ) : null}
          <div className="text-center">
            <span className="sh-chip">{t("weddingOf")}</span>
          </div>
          <div className="sh-couple-grid">
            <article className="sh-person">
              <Portrait
                initial={initialOf(section.data.partnerAFullName || invitation.partnerAName)}
                name={section.data.partnerAFullName || invitation.partnerAName}
                photoUrl={section.data.partnerAPhotoUrl}
                alt={t("partnerPhotoAlt", {
                  name: section.data.partnerAFullName || invitation.partnerAName,
                })}
              />
              <h2 className="sh-display sh-person-name">
                {section.data.partnerAFullName || invitation.partnerAName}
              </h2>
              {section.data.partnerAParents ? (
                <p className="sh-person-parents">{section.data.partnerAParents}</p>
              ) : null}
            </article>
            <article className="sh-person">
              <Portrait
                initial={initialOf(section.data.partnerBFullName || invitation.partnerBName)}
                name={section.data.partnerBFullName || invitation.partnerBName}
                photoUrl={section.data.partnerBPhotoUrl}
                alt={t("partnerPhotoAlt", {
                  name: section.data.partnerBFullName || invitation.partnerBName,
                })}
              />
              <h2 className="sh-display sh-person-name">
                {section.data.partnerBFullName || invitation.partnerBName}
              </h2>
              {section.data.partnerBParents ? (
                <p className="sh-person-parents">{section.data.partnerBParents}</p>
              ) : null}
            </article>
          </div>
        </section>,
      );
    }

    if (section.type === "story" && section.data.body) {
      nodes.push(
        <section key={section.id} className="sh-section">
          <div className="sh-card">
            <p className="sh-kicker">{t("weddingOf")}</p>
            <h2 className="sh-display sh-h2">{section.data.title}</h2>
            <p className="sh-story-body">{section.data.body}</p>
          </div>
        </section>,
      );
    }

    if (section.type === "schedule" && invitation.sessions.length > 0) {
      const tabItems = invitation.sessions.map((session) => {
        const parts = session.startsAt ? dateParts(session.startsAt, invitation.timezone) : null;
        const startClock = session.startsAt
          ? formatClock(session.startsAt, invitation.timezone)
          : null;
        const endClock = session.endsAt ? formatClock(session.endsAt, invitation.timezone) : null;
        return {
          id: session.id,
          name: session.name,
          dateText: parts ? `${parts.weekday}, ${parts.day} ${parts.month} ${parts.year}` : null,
          timeText:
            startClock && endClock
              ? `${startClock} – ${endClock}`
              : (startClock ?? endClock ?? null),
          venueName: session.venueName,
          venueAddress: session.venueAddress,
          mapsUrl: session.mapsUrl,
        };
      });

      nodes.push(
        <section key={section.id} className="sh-section">
          <span className="sh-chip">{section.data.title}</span>
          {section.data.intro ? <p className="sh-story-body">{section.data.intro}</p> : null}
          <SinemaSessionTabs
            sessions={tabItems}
            labels={{
              openMaps: t("openMaps"),
              copyAddress: t("copyAddress"),
              addressCopied: t("addressCopied"),
              addressCopyFailed: t("addressCopyFailed"),
            }}
          />
        </section>,
      );
    }

    if (section.type === "gallery" && section.data.imageUrls.length > 0) {
      const cols = galleryColumns(section.data.imageUrls, 2);
      const images = section.data.imageUrls.map((url, idx) => ({
        url,
        alt: t("lightboxOpen", { n: idx + 1 }),
      }));
      nodes.push(
        <section key={section.id} className="sh-section">
          <span className="sh-chip">{section.data.title}</span>
          <LightboxGroup
            images={images}
            labels={{
              close: t("lightboxClose"),
              prev: t("lightboxPrev"),
              next: t("lightboxNext"),
            }}
          >
            <div className="sh-gallery">
              {cols.map((column, colIdx) => (
                <div key={colIdx} className="sh-gallery-col">
                  {column.map((item) => (
                    <LightboxTrigger
                      key={`${item.url}-${item.n}`}
                      index={item.n - 1}
                      label={t("lightboxOpen", { n: item.n })}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- URL galeri dinamis */}
                      <img
                        src={item.url}
                        alt={t("lightboxOpen", { n: item.n })}
                        width={600}
                        height={800}
                        loading="lazy"
                        className={`sh-gallery-img sh-gallery-${item.shape}`}
                      />
                    </LightboxTrigger>
                  ))}
                </div>
              ))}
            </div>
          </LightboxGroup>
        </section>,
      );
    }

    if (
      section.type === "envelope" &&
      (section.data.bankAccounts.length > 0 || section.data.qrisImageUrl)
    ) {
      nodes.push(
        <section key={section.id} className="sh-section text-center">
          <span className="sh-chip">{section.data.title}</span>
          {section.data.note ? (
            <p className="sh-story-body" style={{ marginBottom: "1.25rem" }}>
              {section.data.note}
            </p>
          ) : (
            <div style={{ height: "1.1rem" }} />
          )}
          <GiftToggle
            accounts={section.data.bankAccounts}
            qrisImageUrl={section.data.qrisImageUrl}
            labels={{
              show: t("giftShow"),
              hide: t("giftHide"),
              copy: t("copyNumber"),
              copied: t("copied"),
              copyFailed: t("copyFailed"),
              holder: t("accountHolder"),
              qrisAlt: t("qrisAlt"),
            }}
          />
        </section>,
      );
    }

    if (section.type === "messages") {
      nodes.push(
        <section key={section.id} className="sh-section">
          <span className="sh-chip">{section.data.title}</span>
          {hasStats ? (
            <dl className="sh-stats" aria-label={t("statsTitle")}>
              <div>
                <dt>{t("statsAttending")}</dt>
                <dd>{stats.attendingGuests}</dd>
              </div>
              <div>
                <dt>{t("statsPax")}</dt>
                <dd>{stats.attendingPax}</dd>
              </div>
              <div>
                <dt>{t("statsDeclined")}</dt>
                <dd>{stats.declinedGuests}</dd>
              </div>
            </dl>
          ) : null}
          <Guestbook
            messages={invitation.messages.map((message) => ({
              id: message.id,
              displayName: message.displayName,
              message: message.message,
            }))}
            labels={{
              empty: t("noMessages"),
              prev: t("guestbookPrev"),
              next: t("guestbookNext"),
              page: t("guestbookPage"),
            }}
          />
        </section>,
      );
    }
  });

  if (messagesIndex < 0 && guestSlot) {
    nodes.push(
      <section key="rsvp" className="sh-section sh-rsvp">
        {guestSlot}
      </section>,
    );
  }

  const Container = isPreview ? "div" : "main";

  return (
    <div
      className={`sh-root ${sinemaDisplay.variable} ${sinemaBody.variable} ${sinemaMono.variable} ${sinemaArabic.variable}`}
      data-heading={template.fontClass === "font-sans" ? "sans" : "serif"}
      style={style}
    >
      <InvitationGate
        className="sh-col"
        trackKey={trackKey}
        accent={template.accent}
        startOpen={isPreview && !previewCover}
        musicPlayLabel={t("musicPlay")}
        musicMuteLabel={t("musicMute")}
      >
        <GateCover className="sh-cover" ariaLabel={t("weddingOf")}>
          {coverImageUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- URL foto sampul dinamis */}
              <img
                src={coverImageUrl}
                alt=""
                width={1200}
                height={1600}
                fetchPriority="high"
                className="sh-cover-media"
              />
              <div className="sh-cover-scrim" aria-hidden="true" />
            </>
          ) : (
            <div className="sh-cover-fallback" aria-hidden="true" />
          )}

          <div className="sh-cover-top sh-mono">
            <span>{dateLabel ?? t("weddingOf")}</span>
            <span>{t("weddingOf")}</span>
          </div>

          <div className="sh-cover-stub">
            <span className="sh-chip">{t("weddingOf")}</span>
            <p className="sh-display sh-cover-names">{names}</p>
            {guestName ? (
              <p className="sh-cover-guest">
                {t("greetingPrefix")}
                <strong>{guestName}</strong>
              </p>
            ) : (
              <p className="sh-cover-guest">{dateLabel ?? ""}</p>
            )}
            <div className="sh-cover-actions">
              <GateOpenButton withMusic autoFocus className="sh-btn">
                {t("openInvitation")}
              </GateOpenButton>
              {trackKey !== "none" ? (
                <>
                  <GateOpenButton withMusic={false} className="sh-btn-ghost">
                    {t("openWithoutMusic")}
                  </GateOpenButton>
                  <p className="sh-muted text-center text-xs">{t("coverMusicNote")}</p>
                </>
              ) : null}
            </div>
          </div>
        </GateCover>

        <GateContent>
          <Container>
            {isPreview ? <p className="sh-preview-banner">{t("previewBanner")}</p> : null}
            {nodes}
            <footer className="sh-closing">
              <h2 className="sh-display sh-h2">{t("closingTitle")}</h2>
              <p className="sh-hero-sub mx-auto mt-3 max-w-xs">{t("closingBody")}</p>
              <p className="sh-display sh-closing-names">{names}</p>
              {showWatermark ? (
                <p className="sh-watermark">{t("watermark", { brand: brand.name })}</p>
              ) : null}
            </footer>
          </Container>
        </GateContent>
      </InvitationGate>
    </div>
  );
}

export default SinemaHangatView;
