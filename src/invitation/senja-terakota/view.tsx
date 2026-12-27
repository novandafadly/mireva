// Senja Terakota: poster golden hour dengan matahari terbenam dari busur konsentris, lintasan matahari untuk jadwal, dan strip geser untuk galeri; Fraunces + Figtree menjaga nuansa hangat dan intim.
import { Fragment, type CSSProperties, type ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import { formatClock } from "@/lib/dates";
import { hasWatermark } from "@/lib/entitlements";
import { ivArabic } from "../shared/arabic-font";
import { CopyAddressButton } from "../shared/copy-address-button";
import { Countdown } from "../shared/countdown";
import { GateContent, GateCover, GateOpenButton, InvitationGate } from "../shared/gate";
import { GiftToggle } from "../shared/gift";
import { Guestbook } from "../shared/guestbook";
import { LightboxGroup, LightboxTrigger } from "../shared/lightbox";
import {
  customHeroHeadline,
  dateParts,
  firstSessionStart,
  formatLongDate,
  galleryColumns,
  initialOf,
  musicTrackOf,
  orderedSections,
} from "../shared/prepare";
import { resolveServerMusicAudioUrl } from "../catalog-audio.server";
import { QuoteLines } from "../shared/quote-lines";
import type { TemplateViewProps } from "../shared/types";
import "./senja.css";
import { senjaBody, senjaDisplay } from "./fonts";
import { RsvpJump } from "../shared/rsvp-jump";
import { ArchInitial, HorizonMark, PathSegment, SunArcs } from "./ornaments";

function Portrait({ initial, photoUrl, alt }: { initial: string; photoUrl: string; alt: string }) {
  if (!photoUrl) return <ArchInitial initial={initial} />;
  return (
    <div className="st-arch">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photoUrl} alt={alt} width={480} height={600} loading="lazy" />
    </div>
  );
}

/**
 * Layout Senja Terakota: hero poster dengan nama bertumpuk di atas matahari terbenam,
 * jadwal sebagai lintasan matahari, pasangan sebagai bingkai lengkung yang saling menimpa,
 * dan galeri strip geser. Data, urutan blok editor, dan override tema sama dengan template lain.
 */
async function SenjaTerakotaView({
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
    "--st-bg": template.pageBg,
    "--st-card": template.cardBg,
    "--st-ink": template.textPrimary,
    "--st-muted": template.textMuted,
    "--st-accent": template.accent,
    "--st-soft": template.accentSoft,
    "--st-line": template.border,
  } as CSSProperties;

  const sections = orderedSections(invitation.sections);
  const messagesIndex = sections.findIndex((section) => section.type === "messages");
  const stats = invitation.rsvpStats;
  const hasStats = stats !== null && stats.attendingGuests + stats.declinedGuests > 0;

  const nodes: ReactNode[] = [];
  if (!sections.some((section) => section.type === "hero")) {
    nodes.push(
      <h1 key="title" className="sr-only">
        {invitation.partnerAName} &amp; {invitation.partnerBName}
      </h1>,
    );
  }
  sections.forEach((section, index) => {
    if (index === messagesIndex && guestSlot) {
      nodes.push(
        <section key="rsvp" className="st-section st-rsvp st-rise">
          {guestSlot}
        </section>,
      );
    }

    if (section.type === "hero") {
      const customHeadline = customHeroHeadline(
        section.data.headline,
        invitation.displayName,
        invitation.partnerAName,
        invitation.partnerBName,
      );
      nodes.push(
        <header key={section.id} className="st-hero">
          <p className="iv-label iv-muted">{t("weddingOf")}</p>
          <h1 className="st-names st-display">
            <span>{invitation.partnerAName}</span>
            <span className="st-amp">&amp;</span>
            <span>{invitation.partnerBName}</span>
          </h1>
          <div className="st-stage">
            <SunArcs />
            {section.data.coverImageUrl ? (
              <div className="st-sunphoto">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={section.data.coverImageUrl}
                  alt=""
                  width={600}
                  height={300}
                  fetchPriority="high"
                />
              </div>
            ) : null}
          </div>
          <div className="st-horizon">
            {dateLabel ? <p className="st-date">{dateLabel}</p> : null}
            {customHeadline ? (
              <p className="st-display mt-1 text-xl italic">{customHeadline}</p>
            ) : null}
            {section.data.subheadline ? (
              <p className="iv-muted mt-2 max-w-sm">{section.data.subheadline}</p>
            ) : null}
            {guestSlot ? <RsvpJump label={t("rsvpJump")} template={template} /> : null}
            <p className="iv-label iv-muted mt-6">{t("scrollHint")}</p>
          </div>
        </header>,
      );
      if (countdownTarget) {
        nodes.push(
          <section key="countdown" className="st-count st-rise">
            <h2 className="iv-label iv-muted mb-4 text-center">{t("countdownTitle")}</h2>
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
      return;
    }

    if (section.type === "couple") {
      const nameA = section.data.partnerAFullName || invitation.partnerAName;
      const nameB = section.data.partnerBFullName || invitation.partnerBName;
      const partners = [
        {
          key: "a",
          name: nameA,
          parents: section.data.partnerAParents,
          photoUrl: section.data.partnerAPhotoUrl,
        },
        {
          key: "b",
          name: nameB,
          parents: section.data.partnerBParents,
          photoUrl: section.data.partnerBPhotoUrl,
        },
      ];
      nodes.push(
        <section key={section.id} className="st-section">
          {section.data.quote ? (
            <QuoteLines text={section.data.quote} className="st-quote st-display st-rise" />
          ) : null}
          <div className="st-pair st-rise">
            {partners.map((partner) => (
              <Fragment key={partner.key}>
                <figure className={`st-p st-p-${partner.key}`}>
                  <Portrait
                    initial={initialOf(partner.name)}
                    photoUrl={partner.photoUrl}
                    alt={t("partnerPhotoAlt", { name: partner.name })}
                  />
                </figure>
                <div className={`st-cap st-cap-${partner.key}`}>
                  <h2 className="st-cap-name st-display">{partner.name}</h2>
                  {partner.parents ? (
                    <p className="iv-muted mt-1 text-sm">{partner.parents}</p>
                  ) : null}
                </div>
              </Fragment>
            ))}
          </div>
        </section>,
      );
      return;
    }

    if (section.type === "story" && section.data.body) {
      nodes.push(
        <section key={section.id} className="st-section st-story">
          <div className="st-rise">
            <h2 className="st-h2 st-display">{section.data.title}</h2>
            <p className="whitespace-pre-line">{section.data.body}</p>
          </div>
        </section>,
      );
      return;
    }

    if (section.type === "schedule" && invitation.sessions.length > 0) {
      nodes.push(
        <section key={section.id} className="st-section">
          <div className="st-rise">
            <h2 className="st-h2 st-display">{section.data.title}</h2>
            {section.data.intro ? <p className="iv-muted mt-4">{section.data.intro}</p> : null}
          </div>
          <ol className="st-path">
            {invitation.sessions.map((session) => {
              const parts = session.startsAt
                ? dateParts(session.startsAt, invitation.timezone)
                : null;
              const startClock = session.startsAt
                ? formatClock(session.startsAt, invitation.timezone)
                : null;
              const endClock = session.endsAt
                ? formatClock(session.endsAt, invitation.timezone)
                : null;
              return (
                <li key={session.id} className="st-stop st-rise">
                  <PathSegment className="st-stop-line" />
                  <span className="st-stop-dot" aria-hidden="true" />
                  <div className="st-stop-body">
                    {parts ? (
                      <p className="st-stop-when">
                        <span className="st-stop-day">{parts.day}</span>
                        <span className="iv-label iv-muted">
                          {parts.weekday}, {parts.month} {parts.year}
                        </span>
                      </p>
                    ) : null}
                    <h3 className="st-stop-title st-display">{session.name}</h3>
                    {startClock ? (
                      <p className="st-stop-time">
                        {endClock ? `${startClock} – ${endClock}` : startClock}
                      </p>
                    ) : null}
                    {session.venueName ? (
                      <p className="mt-2 font-medium">{session.venueName}</p>
                    ) : null}
                    {session.venueAddress ? (
                      <p className="iv-muted text-sm">{session.venueAddress}</p>
                    ) : null}
                    {session.venueName || session.venueAddress || session.mapsUrl ? (
                      <div className="iv-session-actions mt-4 justify-start">
                        <CopyAddressButton
                          venueName={session.venueName}
                          venueAddress={session.venueAddress}
                          label={t("copyAddress")}
                          copiedLabel={t("addressCopied")}
                          failedLabel={t("addressCopyFailed")}
                        />
                        {session.mapsUrl ? (
                          <a
                            href={session.mapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="iv-btn"
                          >
                            {t("openMaps")}
                          </a>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>,
      );
      return;
    }

    if (section.type === "gallery" && section.data.imageUrls.length > 0) {
      const items = galleryColumns(section.data.imageUrls, 1)[0] ?? [];
      const lightboxImages = section.data.imageUrls.map((url, i) => ({
        url,
        alt: `${section.data.title} ${i + 1}`,
      }));
      nodes.push(
        <section key={section.id} className="st-section st-gallery">
          <div className="st-head st-rise">
            <h2 className="st-h2 st-display">{section.data.title}</h2>
          </div>
          <LightboxGroup
            images={lightboxImages}
            labels={{
              close: t("lightboxClose"),
              prev: t("lightboxPrev"),
              next: t("lightboxNext"),
            }}
          >
            {/* Wilayah gulir fokusable agar strip bisa digeser dengan panah keyboard. */}
            <div className="st-strip" role="region" aria-label={section.data.title} tabIndex={0}>
              {items.map((item) => (
                <LightboxTrigger
                  key={item.n}
                  index={item.n - 1}
                  label={t("lightboxOpen", { n: item.n })}
                  className="st-card"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.url}
                    alt={`${section.data.title} ${item.n}`}
                    width={600}
                    height={750}
                    loading="lazy"
                  />
                </LightboxTrigger>
              ))}
            </div>
          </LightboxGroup>
        </section>,
      );
      return;
    }

    if (
      section.type === "envelope" &&
      (section.data.bankAccounts.length > 0 || section.data.qrisImageUrl)
    ) {
      nodes.push(
        <section key={section.id} className="st-section st-gift st-center">
          <div className="st-rise text-center">
            <h2 className="st-h2 st-display">{section.data.title}</h2>
            {section.data.note ? (
              <p className="iv-muted mx-auto mt-4 mb-8 max-w-sm">{section.data.note}</p>
            ) : null}
          </div>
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
              downloadQris: t("downloadQris"),
            }}
          />
        </section>,
      );
      return;
    }

    if (section.type === "messages") {
      nodes.push(
        <section key={section.id} className="st-section">
          <h2 className="st-h2 st-display st-rise mb-6">{section.data.title}</h2>
          {hasStats ? (
            <dl className="st-stats st-rise" aria-label={t("statsTitle")}>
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
      <section key="rsvp" className="st-section st-rsvp st-rise">
        {guestSlot}
      </section>,
    );
  }

  const Container = isPreview ? "div" : "main";
  const names = `${invitation.partnerAName} & ${invitation.partnerBName}`;

  return (
    <div
      className={`st-root ${senjaDisplay.variable} ${senjaBody.variable} ${ivArabic.variable}`}
      data-heading={template.fontClass === "font-sans" ? "sans" : "serif"}
      style={style}
    >
      <InvitationGate
        className="st-col"
        trackKey={trackKey}
        musicAudioUrl={resolveServerMusicAudioUrl(invitation.sections)}
        accent={template.accent}
        startOpen={isPreview && !previewCover}
        storageKey={isPreview ? undefined : `iv-open:${invitation.slug}`}
        musicPlayLabel={t("musicPlay")}
        musicMuteLabel={t("musicMute")}
      >
        <GateCover className="st-cover" ariaLabel={t("weddingOf")}>
          <SunArcs className="st-cover-sun" />
          <p className="iv-label iv-muted">{t("weddingOf")}</p>
          {coverImageUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={coverImageUrl}
              alt=""
              width={96}
              height={96}
              className="iv-cover-thumb"
              style={{ marginInline: 0 }}
            />
          ) : null}
          <p className="st-cover-names st-display">{names}</p>
          {dateLabel ? <p className="font-medium">{dateLabel}</p> : null}
          {guestName ? (
            <div className="st-cover-guest">
              <span className="iv-muted text-sm">{t("greetingPrefix")}</span>
              <strong>{guestName}</strong>
            </div>
          ) : (
            <div className="h-6" />
          )}
          <GateOpenButton withMusic autoFocus className="iv-btn iv-btn--solid">
            {t("openInvitation")}
          </GateOpenButton>
          {trackKey !== "none" ? (
            <div className="mt-2 flex flex-col items-start">
              <GateOpenButton withMusic={false} className="iv-textbtn">
                {t("openWithoutMusic")}
              </GateOpenButton>
              <p className="iv-muted max-w-64 text-xs">{t("coverMusicNote")}</p>
            </div>
          ) : null}
        </GateCover>

        <GateContent>
          <Container>
            {isPreview ? <p className="iv-label st-preview">{t("previewBanner")}</p> : null}
            {nodes}
            <section className="st-closing st-center">
              <HorizonMark className="st-mark" />
              <h2 className="st-h2 st-display mt-6 inline-block">{t("closingTitle")}</h2>
              <p className="iv-muted mx-auto mt-3 max-w-xs">{t("closingBody")}</p>
              <p className="st-closing-names st-display">
                {invitation.partnerAName} &amp; {invitation.partnerBName}
              </p>
              <div className="st-stage">
                <SunArcs />
              </div>
              {showWatermark ? (
                <p className="st-foot">{t("watermark", { brand: brand.name })}</p>
              ) : null}
            </section>
          </Container>
        </GateContent>
      </InvitationGate>
    </div>
  );
}
export default SenjaTerakotaView;
