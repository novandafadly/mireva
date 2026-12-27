// Desain: bingkai lengkung runcing ala gunungan di pita marun untuk nuansa sakral, Marcellus + Lora, ornamen kisi elips orisinal.
import type { CSSProperties, ReactNode } from "react";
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
  initialOf,
  musicTrackOf,
  orderedSections,
} from "../shared/prepare";
import { resolveServerMusicAudioUrl } from "../catalog-audio.server";
import { QuoteLines } from "../shared/quote-lines";
import type { TemplateViewProps } from "../shared/types";
import "./adat.css";
import { aaBody, aaDisplay } from "./fonts";
import { RsvpJump } from "../shared/rsvp-jump";
import { ArchClipDefs, ArchFrame, CornerMark, DiamondDivider, InitialMedal } from "./ornaments";

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

function SectionHead({ title, intro }: { title: string; intro?: string }) {
  return (
    <div className="aa-head aa-rise">
      <DiamondDivider className="aa-divider-lg" />
      <h2 className="aa-h2 aa-display">{title}</h2>
      {intro ? <p className="aa-muted aa-intro">{intro}</p> : null}
    </div>
  );
}

function Panel({
  name,
  parents,
  photoUrl,
  alt,
}: {
  name: string;
  parents: string;
  photoUrl: string;
  alt: string;
}) {
  return (
    <div className="aa-panel">
      <div className="aa-portrait">
        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl} alt={alt} width={480} height={600} loading="lazy" />
        ) : (
          <InitialMedal initial={initialOf(name)} />
        )}
      </div>
      <h3 className="aa-panel-name aa-display">{name}</h3>
      {parents ? (
        <p className="aa-panel-parents">
          <span>{parents}</span>
        </p>
      ) : null}
    </div>
  );
}

/**
 * Layout Adat Anggun: pita marun dengan bingkai lengkung runcing, dua panel mempelai yang
 * saling berhadapan, rangkaian acara bernomor, galeri berbingkai ganda, dan penutup berupa
 * doa. Model data, urutan blok editor, dan override tema pemilik sama dengan template lain.
 */
async function AdatAnggunView({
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
    "--aa-bg": template.pageBg,
    "--aa-card": template.cardBg,
    "--aa-ink": template.textPrimary,
    "--aa-muted": template.textMuted,
    "--aa-accent": template.accent,
    "--aa-soft": template.accentSoft,
    "--aa-line": template.border,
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
        <section key="rsvp" className="aa-section aa-rsvp aa-rise">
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
      const cover = section.data.coverImageUrl;
      nodes.push(
        <header key={section.id} className="aa-hero aa-band">
          <ArchClipDefs />
          <p className="aa-label aa-hero-salute">{t("weddingOf")}</p>
          <ArchFrame
            id="aa-hero"
            className="aa-hero-arch"
            photo={
              cover ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={cover}
                    alt=""
                    width={1200}
                    height={1800}
                    fetchPriority="high"
                    className="aa-arch-photo"
                  />
                  <div className="aa-arch-shade" />
                </>
              ) : null
            }
          >
            <h1 className="aa-names aa-display">
              <span>{invitation.partnerAName}</span>
              <span className="aa-amp" aria-hidden="true">
                &amp;
              </span>
              <span className="aa-sr">&amp;</span>
              <span>{invitation.partnerBName}</span>
            </h1>
          </ArchFrame>
          <div className="aa-hero-meta">
            {dateLabel ? <p className="aa-date aa-display">{dateLabel}</p> : null}
            {customHeadline ? <p className="aa-hero-line">{customHeadline}</p> : null}
            {section.data.subheadline ? (
              <p className="aa-hero-sub aa-muted">{section.data.subheadline}</p>
            ) : null}
            {guestSlot ? <RsvpJump label={t("rsvpJump")} template={template} /> : null}
          </div>
          {countdownTarget ? (
            <div className="aa-countdown">
              <h2 className="aa-label">{t("countdownTitle")}</h2>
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
            </div>
          ) : null}
          <p className="aa-label aa-muted aa-scroll">{t("scrollHint")}</p>
        </header>,
        <div key={`${section.id}-band`} className="aa-pattern-band" aria-hidden="true" />,
      );
      return;
    }

    if (section.type === "couple") {
      const nameA = section.data.partnerAFullName || invitation.partnerAName;
      const nameB = section.data.partnerBFullName || invitation.partnerBName;
      nodes.push(
        <section key={section.id} className="aa-section">
          {section.data.quote ? (
            <QuoteLines text={section.data.quote} className="aa-quote aa-rise" />
          ) : null}
          <div className="aa-couple aa-rise">
            <Panel
              name={nameA}
              parents={section.data.partnerAParents}
              photoUrl={section.data.partnerAPhotoUrl}
              alt={t("partnerPhotoAlt", { name: nameA })}
            />
            <span className="aa-couple-amp aa-display" aria-hidden="true">
              &amp;
            </span>
            <Panel
              name={nameB}
              parents={section.data.partnerBParents}
              photoUrl={section.data.partnerBPhotoUrl}
              alt={t("partnerPhotoAlt", { name: nameB })}
            />
          </div>
        </section>,
      );
      return;
    }

    if (section.type === "story" && section.data.body) {
      nodes.push(
        <section key={section.id} className="aa-section aa-soft">
          <SectionHead title={section.data.title} />
          <p className="aa-story aa-rise">{section.data.body}</p>
        </section>,
      );
      return;
    }

    if (section.type === "schedule" && invitation.sessions.length > 0) {
      nodes.push(
        <section key={section.id} className="aa-section">
          <SectionHead title={section.data.title} intro={section.data.intro} />
          <ol className="aa-order">
            {invitation.sessions.map((session, i) => {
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
                <li key={session.id} className="aa-event aa-rise">
                  <span className="aa-numeral aa-display" aria-hidden="true">
                    {ROMAN[i] ?? i + 1}
                  </span>
                  <h3 className="aa-event-title aa-display">{session.name}</h3>
                  {parts ? (
                    <p className="aa-event-date">
                      {parts.weekday}, {parts.day} {parts.month} {parts.year}
                    </p>
                  ) : null}
                  {startClock ? (
                    <p className="aa-event-time">
                      {endClock ? `${startClock} – ${endClock}` : startClock}
                    </p>
                  ) : null}
                  {session.venueName ? <p className="aa-event-venue">{session.venueName}</p> : null}
                  {session.venueAddress ? (
                    <p className="aa-muted aa-event-addr">{session.venueAddress}</p>
                  ) : null}
                  {session.venueName || session.venueAddress || session.mapsUrl ? (
                    <div className="iv-session-actions aa-event-btn">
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
                  {i < invitation.sessions.length - 1 ? (
                    <DiamondDivider className="aa-divider-sm" />
                  ) : null}
                </li>
              );
            })}
          </ol>
        </section>,
      );
      return;
    }

    if (section.type === "gallery" && section.data.imageUrls.length > 0) {
      const lightboxImages = section.data.imageUrls.map((url, i) => ({
        url,
        alt: `${section.data.title} ${i + 1}`,
      }));
      nodes.push(
        <section key={section.id} className="aa-section aa-soft">
          <SectionHead title={section.data.title} />
          <LightboxGroup
            images={lightboxImages}
            labels={{
              close: t("lightboxClose"),
              prev: t("lightboxPrev"),
              next: t("lightboxNext"),
            }}
          >
            <div className="aa-gallery">
              {section.data.imageUrls.map((url, i) => (
                <figure key={`${url}-${i}`} className="aa-frame aa-rise">
                  <CornerMark corner="tl" />
                  <CornerMark corner="tr" />
                  <CornerMark corner="bl" />
                  <CornerMark corner="br" />
                  <LightboxTrigger index={i} label={t("lightboxOpen", { n: i + 1 })}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={`${section.data.title} ${i + 1}`}
                      width={600}
                      height={800}
                      loading="lazy"
                    />
                  </LightboxTrigger>
                </figure>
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
        <section key={section.id} className="aa-section aa-gift">
          <SectionHead title={section.data.title} intro={section.data.note} />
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
        <section key={section.id} className="aa-section">
          <SectionHead title={section.data.title} />
          {hasStats ? (
            <dl className="aa-stats aa-rise" aria-label={t("statsTitle")}>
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
      <section key="rsvp" className="aa-section aa-rsvp aa-rise">
        {guestSlot}
      </section>,
    );
  }

  const Container = isPreview ? "div" : "main";
  const names = `${invitation.partnerAName} & ${invitation.partnerBName}`;

  return (
    <div
      className={`aa-root ${aaDisplay.variable} ${aaBody.variable} ${ivArabic.variable}`}
      data-heading={template.fontClass === "font-sans" ? "sans" : "serif"}
      style={style}
    >
      <InvitationGate
        className="aa-col"
        trackKey={trackKey}
        musicAudioUrl={resolveServerMusicAudioUrl(invitation.sections)}
        accent={template.accent}
        startOpen={isPreview && !previewCover}
        storageKey={isPreview ? undefined : `iv-open:${invitation.slug}`}
        musicPlayLabel={t("musicPlay")}
        musicMuteLabel={t("musicMute")}
      >
        <GateCover className="aa-cover aa-band" ariaLabel={t("weddingOf")}>
          <div className="aa-cover-pattern" aria-hidden="true" />
          <p className="aa-label aa-cover-line">{t("weddingOf")}</p>
          {coverImageUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={coverImageUrl} alt="" width={96} height={96} className="iv-cover-thumb" />
          ) : null}
          <p className="aa-cover-names aa-display">{names}</p>
          {dateLabel ? <p className="aa-muted aa-cover-date">{dateLabel}</p> : null}
          {guestName ? (
            <div className="aa-cover-guest">
              <span className="aa-muted">{t("greetingPrefix")}</span>
              <strong className="aa-display">{guestName}</strong>
            </div>
          ) : null}
          <GateOpenButton withMusic autoFocus className="iv-btn iv-btn--solid">
            {t("openInvitation")}
          </GateOpenButton>
          {trackKey !== "none" ? (
            <div className="aa-cover-alt">
              <GateOpenButton withMusic={false} className="iv-textbtn">
                {t("openWithoutMusic")}
              </GateOpenButton>
              <p className="aa-muted">{t("coverMusicNote")}</p>
            </div>
          ) : null}
        </GateCover>

        <GateContent>
          <Container>
            {isPreview ? <p className="aa-preview aa-label">{t("previewBanner")}</p> : null}
            {nodes}
            <div className="aa-pattern-band" aria-hidden="true" />
            <section className="aa-closing aa-band">
              <DiamondDivider className="aa-divider-lg" />
              <h2 className="aa-h2 aa-display">{t("closingTitle")}</h2>
              <p className="aa-closing-body">{t("closingBody")}</p>
              <p className="aa-closing-names aa-display">
                {invitation.partnerAName} &amp; {invitation.partnerBName}
              </p>
              {showWatermark ? (
                <p className="aa-muted aa-watermark">{t("watermark", { brand: brand.name })}</p>
              ) : null}
            </section>
          </Container>
        </GateContent>
      </InvitationGate>
    </div>
  );
}
export default AdatAnggunView;
