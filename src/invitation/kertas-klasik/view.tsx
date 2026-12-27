// Desain: kartu undangan cetak formal (simetris, bingkai ganda, segel monogram, penanda angka Romawi, program acara bertitik) agar terasa seperti satu set kertas bergading.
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
import "./kk.css";
import { kkBody, kkDisplay } from "./fonts";
import { RsvpJump } from "../shared/rsvp-jump";
import { Fleuron, Monogram, Stamp } from "./ornaments";

const ROMAN: [number, string][] = [
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"],
];

function toRoman(value: number): string {
  let rest = value;
  let out = "";
  for (const [n, symbol] of ROMAN) {
    while (rest >= n) {
      out += symbol;
      rest -= n;
    }
  }
  return out;
}

function Head({ numeral, title, intro }: { numeral: string; title?: string; intro?: string }) {
  return (
    <div className="kk-head kk-rise">
      <span className="kk-numeral" aria-hidden="true">
        {numeral}
      </span>
      {title ? <h2 className="kk-h2 kk-display">{title}</h2> : null}
      {intro ? <p className="kk-muted kk-intro">{intro}</p> : null}
      <Fleuron className="kk-fleuron" />
    </div>
  );
}

function Portrait({ initial, photoUrl, alt }: { initial: string; photoUrl: string; alt: string }) {
  return (
    <div className="kk-oval">
      {photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photoUrl} alt={alt} width={480} height={600} loading="lazy" />
      ) : (
        <span className="kk-oval-initial kk-display" aria-hidden="true">
          {initial}
        </span>
      )}
    </div>
  );
}

async function KertasKlasikView({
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
  const nameA = invitation.partnerAName;
  const nameB = invitation.partnerBName;
  const initialA = initialOf(nameA);
  const initialB = initialOf(nameB);
  const heroSection = invitation.sections.find((s) => s.type === "hero");
  const coverImageUrl =
    heroSection && heroSection.type === "hero" ? heroSection.data.coverImageUrl : "";

  const style = {
    "--kk-bg": template.pageBg,
    "--kk-card": template.cardBg,
    "--kk-ink": template.textPrimary,
    "--kk-muted": template.textMuted,
    "--iv-muted": template.textMuted,
    "--kk-accent": template.accent,
    "--kk-soft": template.accentSoft,
    "--kk-line": template.border,
  } as CSSProperties;

  const sections = orderedSections(invitation.sections);
  const messagesIndex = sections.findIndex((section) => section.type === "messages");
  const stats = invitation.rsvpStats;
  const hasStats = stats !== null && stats.attendingGuests + stats.declinedGuests > 0;

  let marker = 0;
  const nextNumeral = () => toRoman(++marker);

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
        <section key="rsvp" className="kk-section kk-rsvp kk-rise">
          {guestSlot}
        </section>,
      );
    }

    if (section.type === "hero") {
      const customHeadline = customHeroHeadline(
        section.data.headline,
        invitation.displayName,
        nameA,
        nameB,
      );
      nodes.push(
        <header key={section.id} className="kk-hero">
          <div className="kk-card">
            <p className="kk-label kk-muted">{t("weddingOf")}</p>
            <Monogram a={initialA} b={initialB} className="kk-seal" />
            <h1 className="kk-names kk-display">
              <span>{nameA}</span> <span className="kk-amp">&amp;</span> <span>{nameB}</span>
            </h1>
            {dateLabel ? <p className="kk-date kk-display">{dateLabel}</p> : null}
            {customHeadline ? <p className="kk-headline">{customHeadline}</p> : null}
            {section.data.subheadline ? (
              <p className="kk-muted kk-sub">{section.data.subheadline}</p>
            ) : null}
            {guestSlot ? <RsvpJump label={t("rsvpJump")} template={template} /> : null}
            {section.data.coverImageUrl ? (
              <figure className="kk-plate">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={section.data.coverImageUrl}
                  alt=""
                  width={800}
                  height={1000}
                  fetchPriority="high"
                />
              </figure>
            ) : null}
            {countdownTarget ? (
              <div className="kk-countdown">
                <h2 className="kk-label kk-muted">{t("countdownTitle")}</h2>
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
            <p className="kk-cue kk-label kk-muted">{t("scrollHint")}</p>
          </div>
        </header>,
      );
      return;
    }

    if (section.type === "couple") {
      const fullA = section.data.partnerAFullName || nameA;
      const fullB = section.data.partnerBFullName || nameB;
      const partners = [
        {
          name: fullA,
          parents: section.data.partnerAParents,
          initial: initialOf(fullA),
          photoUrl: section.data.partnerAPhotoUrl,
        },
        {
          name: fullB,
          parents: section.data.partnerBParents,
          initial: initialOf(fullB),
          photoUrl: section.data.partnerBPhotoUrl,
        },
      ];
      nodes.push(
        <section key={section.id} className="kk-section">
          <Head numeral={nextNumeral()} />
          {section.data.quote ? (
            <QuoteLines text={section.data.quote} className="kk-quote kk-rise" />
          ) : null}
          {partners.map((partner, i) => (
            <div key={i}>
              {i === 1 ? (
                <p className="kk-between kk-display kk-rise" aria-hidden="true">
                  &amp;
                </p>
              ) : null}
              <div className="kk-partner kk-rise">
                <Portrait
                  initial={partner.initial}
                  photoUrl={partner.photoUrl}
                  alt={t("partnerPhotoAlt", { name: partner.name })}
                />
                <h2 className="kk-partner-name kk-display">{partner.name}</h2>
                {partner.parents ? <p className="kk-muted kk-parents">{partner.parents}</p> : null}
              </div>
            </div>
          ))}
        </section>,
      );
      return;
    }

    if (section.type === "story" && section.data.body) {
      nodes.push(
        <section key={section.id} className="kk-section kk-paper">
          <Head numeral={nextNumeral()} title={section.data.title} />
          <div className="kk-story kk-rise">
            <p>{section.data.body}</p>
          </div>
        </section>,
      );
      return;
    }

    if (section.type === "schedule" && invitation.sessions.length > 0) {
      nodes.push(
        <section key={section.id} className="kk-section">
          <Head numeral={nextNumeral()} title={section.data.title} intro={section.data.intro} />
          <div className="kk-program">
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
                <article key={session.id} className="kk-event kk-rise">
                  {parts ? (
                    <p className="kk-label kk-muted">
                      {parts.weekday}, {parts.day} {parts.month} {parts.year}
                    </p>
                  ) : null}
                  <div className="kk-row">
                    {startClock ? (
                      <span className="kk-time">
                        {endClock ? `${startClock} – ${endClock}` : startClock}
                      </span>
                    ) : null}
                    {startClock ? <span className="kk-leader" aria-hidden="true" /> : null}
                    <h3 className="kk-event-name kk-display">{session.name}</h3>
                  </div>
                  {session.venueName ? <p className="kk-venue">{session.venueName}</p> : null}
                  {session.venueAddress ? (
                    <p className="kk-muted kk-address">{session.venueAddress}</p>
                  ) : null}
                  {session.venueName || session.venueAddress || session.mapsUrl ? (
                    <div className="iv-session-actions">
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
                </article>
              );
            })}
          </div>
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
        <section key={section.id} className="kk-section kk-paper">
          <Head numeral={nextNumeral()} title={section.data.title} />
          <LightboxGroup
            images={lightboxImages}
            labels={{
              close: t("lightboxClose"),
              prev: t("lightboxPrev"),
              next: t("lightboxNext"),
            }}
          >
            <div className="kk-gallery">
              {section.data.imageUrls.map((url, i) => (
                <figure key={`${url}-${i}`} className="kk-print">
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
        <section key={section.id} className="kk-section">
          <Head numeral={nextNumeral()} title={section.data.title} intro={section.data.note} />
          <div className="kk-gift kk-rise">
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
          </div>
        </section>,
      );
      return;
    }

    if (section.type === "messages") {
      nodes.push(
        <section key={section.id} className="kk-section kk-paper">
          <Head numeral={nextNumeral()} title={section.data.title} />
          {hasStats ? (
            <dl className="kk-stats kk-rise" aria-label={t("statsTitle")}>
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
      <section key="rsvp" className="kk-section kk-rsvp kk-rise">
        {guestSlot}
      </section>,
    );
  }

  const Container = isPreview ? "div" : "main";

  return (
    <div
      className={`kk-root ${kkDisplay.variable} ${kkBody.variable} ${ivArabic.variable}`}
      data-heading={template.fontClass === "font-sans" ? "sans" : "serif"}
      style={style}
    >
      <InvitationGate
        className="kk-col"
        trackKey={trackKey}
        musicAudioUrl={resolveServerMusicAudioUrl(invitation.sections)}
        accent={template.accent}
        startOpen={isPreview && !previewCover}
        storageKey={isPreview ? undefined : `iv-open:${invitation.slug}`}
        musicPlayLabel={t("musicPlay")}
        musicMuteLabel={t("musicMute")}
      >
        <GateCover className="kk-cover" ariaLabel={t("weddingOf")}>
          <div className="kk-card kk-cover-card">
            <p className="kk-label kk-muted">{t("weddingOf")}</p>
            {coverImageUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={coverImageUrl} alt="" width={96} height={96} className="iv-cover-thumb" />
            ) : (
              <Monogram a={initialA} b={initialB} className="kk-seal kk-seal--cover" />
            )}
            <p className="kk-names kk-display">
              <span>{nameA}</span> <span className="kk-amp">&amp;</span> <span>{nameB}</span>
            </p>
            {dateLabel ? <p className="kk-date kk-display">{dateLabel}</p> : null}
            {guestName ? (
              <div className="kk-guest">
                <span className="kk-muted">{t("greetingPrefix")}</span>
                <strong className="kk-display">{guestName}</strong>
              </div>
            ) : null}
            <GateOpenButton withMusic autoFocus className="iv-btn iv-btn--solid">
              {t("openInvitation")}
            </GateOpenButton>
            {trackKey !== "none" ? (
              <div className="kk-cover-alt">
                <GateOpenButton withMusic={false} className="iv-textbtn">
                  {t("openWithoutMusic")}
                </GateOpenButton>
                <p className="kk-muted">{t("coverMusicNote")}</p>
              </div>
            ) : null}
          </div>
        </GateCover>

        <GateContent>
          <Container>
            {isPreview ? <p className="kk-preview kk-label">{t("previewBanner")}</p> : null}
            {nodes}
            <section className="kk-closing">
              <Stamp
                a={initialA}
                b={initialB}
                ringText={`${nameA} & ${nameB}`.toUpperCase()}
                className="kk-stamp"
              />
              <h2 className="kk-h2 kk-display">{t("closingTitle")}</h2>
              <p className="kk-closing-body">{t("closingBody")}</p>
              <p className="kk-closing-names kk-display">
                {nameA} &amp; {nameB}
              </p>
              {showWatermark ? (
                <p className="kk-watermark">{t("watermark", { brand: brand.name })}</p>
              ) : null}
            </section>
          </Container>
        </GateContent>
      </InvitationGate>
    </div>
  );
}
export default KertasKlasikView;
