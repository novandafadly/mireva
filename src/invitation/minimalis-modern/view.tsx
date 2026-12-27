// Desain: editorial Swiss monokrom, nama raksasa rata kiri dan rel indeks bernomor dengan garis rambut, karena template ini menjual ketenangan dan tipografi, bukan ornamen.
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
  firstSessionStart,
  galleryColumns,
  initialOf,
  musicTrackOf,
  orderedSections,
} from "../shared/prepare";
import { resolveServerMusicAudioUrl } from "../catalog-audio.server";
import { QuoteLines } from "../shared/quote-lines";
import type { TemplateViewProps } from "../shared/types";
import "./mm.css";
import { mmBody, mmDisplay } from "./fonts";
import { RsvpJump } from "../shared/rsvp-jump";
import { InitialPlate, PlusMark } from "./ornaments";

/** Tanggal numerik DD / MM / YYYY dalam zona waktu pernikahan. */
function numericDate(value: string | null, timezone: string) {
  if (!value) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (iso) return { dd: iso[3]!, mm: iso[2]!, yyyy: iso[1]! };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const pick = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-GB", { timeZone: timezone, ...options }).format(date);
  return {
    dd: pick({ day: "2-digit" }),
    mm: pick({ month: "2-digit" }),
    yyyy: pick({ year: "numeric" }),
  };
}

function SectionHead({ no, title, intro }: { no: string; title: string; intro?: string }) {
  return (
    <header className="mm-head">
      <div className="mm-head-rail">
        <span className="mm-no">{no}</span>
        <span className="mm-rule" aria-hidden="true" />
      </div>
      <h2 className="mm-h2 mm-display">{title}</h2>
      {intro ? <p className="mm-muted mm-intro">{intro}</p> : null}
    </header>
  );
}

function DateBlock({
  date,
  className,
}: {
  date: { dd: string; mm: string; yyyy: string };
  className?: string;
}) {
  return (
    <p className={className} aria-hidden="true">
      <span>{date.dd}</span>
      <i>/</i>
      <span>{date.mm}</span>
      <i>/</i>
      <span>{date.yyyy}</span>
    </p>
  );
}

async function MinimalisModernView({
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
  const countdownTarget = firstSessionStart(invitation.sessions);
  const date = numericDate(invitation.dateStart, invitation.timezone);
  const dateSr = date ? `${date.dd}-${date.mm}-${date.yyyy}` : null;
  const heroSection = invitation.sections.find((s) => s.type === "hero");
  const coverImageUrl =
    heroSection && heroSection.type === "hero" ? heroSection.data.coverImageUrl : "";

  const style = {
    "--mm-bg": template.pageBg,
    "--mm-card": template.cardBg,
    "--mm-ink": template.textPrimary,
    "--mm-muted": template.textMuted,
    "--mm-accent": template.accent,
    "--mm-soft": template.accentSoft,
    "--mm-line": template.border,
  } as CSSProperties;

  const sections = orderedSections(invitation.sections);
  const messagesIndex = sections.findIndex((section) => section.type === "messages");
  const stats = invitation.rsvpStats;
  const hasStats = stats !== null && stats.attendingGuests + stats.declinedGuests > 0;

  const isRendered = (section: (typeof sections)[number]) => {
    if (section.type === "hero" || section.type === "couple") return true;
    if (section.type === "story") return Boolean(section.data.body);
    if (section.type === "schedule") return invitation.sessions.length > 0;
    if (section.type === "messages") return true;
    if (section.type === "gallery") return section.data.imageUrls.length > 0;
    if (section.type === "envelope")
      return section.data.bankAccounts.length > 0 || Boolean(section.data.qrisImageUrl);
    return false;
  };
  const numbered = sections.filter((section) => section.type !== "hero" && isRendered(section));
  const noOf = (id: string) =>
    String(numbered.findIndex((section) => section.id === id) + 1).padStart(2, "0");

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
        <section key="rsvp" className="mm-section mm-rsvp">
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
        <header key={section.id} className="mm-hero">
          <div className="mm-hero-meta mm-muted">
            <PlusMark />
            <span className="mm-label">{t("weddingOf")}</span>
            <span className="mm-no">00</span>
          </div>
          <h1 className="mm-names mm-display">
            <span>{invitation.partnerAName}</span>
            <span className="mm-amp" aria-hidden="true">
              &amp;
            </span>
            <span className="sr-only">&amp;</span>
            <span>{invitation.partnerBName}</span>
          </h1>
          <span className="mm-rule" aria-hidden="true" />
          {date ? (
            <>
              <DateBlock date={date} className="mm-date" />
              <span className="sr-only">{dateSr}</span>
            </>
          ) : null}
          {customHeadline ? <p className="mm-headline mm-display">{customHeadline}</p> : null}
          {section.data.subheadline ? (
            <p className="mm-muted mm-sub">{section.data.subheadline}</p>
          ) : null}
          {guestSlot ? <RsvpJump label={t("rsvpJump")} template={template} /> : null}
          {section.data.coverImageUrl ? (
            <div className="mm-hero-media">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={section.data.coverImageUrl}
                alt=""
                width={1200}
                height={1500}
                fetchPriority="high"
              />
            </div>
          ) : null}
          <p className="mm-muted mm-label mm-scroll">{t("scrollHint")}</p>
        </header>,
      );
      if (countdownTarget) {
        nodes.push(
          <section key="countdown" className="mm-section mm-count">
            <h2 className="mm-label mm-muted">{t("countdownTitle")}</h2>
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
          key: "A",
          name: nameA,
          parents: section.data.partnerAParents,
          photoUrl: section.data.partnerAPhotoUrl,
        },
        {
          key: "B",
          name: nameB,
          parents: section.data.partnerBParents,
          photoUrl: section.data.partnerBPhotoUrl,
        },
      ];
      nodes.push(
        <section key={section.id} className="mm-section">
          <SectionHead no={noOf(section.id)} title={t("weddingOf")} />
          {section.data.quote ? (
            <QuoteLines text={section.data.quote} className="mm-quote mm-display" />
          ) : null}
          <div className="mm-couple">
            {partners.map((partner) => (
              <figure key={partner.key} className="mm-partner">
                {partner.photoUrl ? (
                  <div className="mm-photo">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={partner.photoUrl}
                      alt={t("partnerPhotoAlt", { name: partner.name })}
                      width={480}
                      height={640}
                      loading="lazy"
                    />
                  </div>
                ) : (
                  <InitialPlate initial={initialOf(partner.name)} className="mm-photo mm-plate" />
                )}
                <figcaption>
                  <span className="mm-no">{partner.key}</span>
                  <strong className="mm-partner-name mm-display">{partner.name}</strong>
                  {partner.parents ? <span className="mm-muted">{partner.parents}</span> : null}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>,
      );
      return;
    }

    if (section.type === "story" && section.data.body) {
      nodes.push(
        <section key={section.id} className="mm-section">
          <SectionHead no={noOf(section.id)} title={section.data.title} />
          <p className="mm-story">{section.data.body}</p>
        </section>,
      );
      return;
    }

    if (section.type === "schedule" && invitation.sessions.length > 0) {
      nodes.push(
        <section key={section.id} className="mm-section">
          <SectionHead
            no={noOf(section.id)}
            title={section.data.title}
            intro={section.data.intro}
          />
          <ol className="mm-table">
            {invitation.sessions.map((session) => {
              const sessionDate = session.startsAt
                ? numericDate(session.startsAt, invitation.timezone)
                : null;
              const startClock = session.startsAt
                ? formatClock(session.startsAt, invitation.timezone)
                : null;
              const endClock = session.endsAt
                ? formatClock(session.endsAt, invitation.timezone)
                : null;
              return (
                <li key={session.id} className="mm-row">
                  <div className="mm-row-when">
                    {sessionDate ? (
                      <span className="mm-row-date">
                        {sessionDate.dd}.{sessionDate.mm}.{sessionDate.yyyy}
                      </span>
                    ) : null}
                    {startClock ? (
                      <span className="mm-row-time">
                        {endClock ? `${startClock} – ${endClock}` : startClock}
                      </span>
                    ) : null}
                  </div>
                  <div className="mm-row-what">
                    <h3 className="mm-row-title mm-display">{session.name}</h3>
                    {session.venueName ? <p className="mm-row-venue">{session.venueName}</p> : null}
                    {session.venueAddress ? (
                      <p className="mm-muted mm-row-address">{session.venueAddress}</p>
                    ) : null}
                    {session.venueName || session.venueAddress || session.mapsUrl ? (
                      <div className="iv-session-actions justify-start">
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
      const columns = galleryColumns(section.data.imageUrls);
      const lightboxImages = section.data.imageUrls.map((url, i) => ({
        url,
        alt: `${section.data.title} ${i + 1}`,
      }));
      nodes.push(
        <section key={section.id} className="mm-section">
          <SectionHead no={noOf(section.id)} title={section.data.title} />
          <LightboxGroup
            images={lightboxImages}
            labels={{
              close: t("lightboxClose"),
              prev: t("lightboxPrev"),
              next: t("lightboxNext"),
            }}
          >
            <div className="mm-gallery">
              {columns.map((column, colIndex) => (
                <div key={colIndex}>
                  {column.map((item) => (
                    <div key={item.n} className="mm-fig">
                      <LightboxTrigger index={item.n - 1} label={t("lightboxOpen", { n: item.n })}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.url}
                          alt={`${section.data.title} ${item.n}`}
                          width={600}
                          height={800}
                          loading="lazy"
                          data-shape={item.shape}
                        />
                      </LightboxTrigger>
                      <span className="mm-cap" aria-hidden="true">
                        {String(item.n).padStart(2, "0")}
                      </span>
                    </div>
                  ))}
                </div>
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
        <section key={section.id} className="mm-section">
          <SectionHead no={noOf(section.id)} title={section.data.title} intro={section.data.note} />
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
        <section key={section.id} className="mm-section">
          <SectionHead no={noOf(section.id)} title={section.data.title} />
          {hasStats ? (
            <dl className="mm-stats" aria-label={t("statsTitle")}>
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
      <section key="rsvp" className="mm-section mm-rsvp">
        {guestSlot}
      </section>,
    );
  }

  const Container = isPreview ? "div" : "main";

  return (
    <div
      className={`mm-root ${mmDisplay.variable} ${mmBody.variable} ${ivArabic.variable}`}
      data-heading={template.fontClass === "font-sans" ? "sans" : "serif"}
      style={style}
    >
      <InvitationGate
        className="mm-col"
        trackKey={trackKey}
        musicAudioUrl={resolveServerMusicAudioUrl(invitation.sections)}
        accent={template.accent}
        startOpen={isPreview && !previewCover}
        storageKey={isPreview ? undefined : `iv-open:${invitation.slug}`}
        musicPlayLabel={t("musicPlay")}
        musicMuteLabel={t("musicMute")}
      >
        <GateCover className="mm-cover" ariaLabel={t("weddingOf")}>
          <div className="mm-hero-meta mm-muted">
            <PlusMark />
            <span className="mm-label">{t("weddingOf")}</span>
            <span className="mm-no">00</span>
          </div>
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
          <p className="mm-cover-names mm-display">
            {invitation.partnerAName}
            <br />
            &amp; {invitation.partnerBName}
          </p>
          <span className="mm-rule mm-rule--static" aria-hidden="true" />
          {date ? <DateBlock date={date} className="mm-date mm-date--cover" /> : null}
          {guestName ? (
            <p className="mm-cover-guest">
              <span className="mm-muted mm-label">{t("greetingPrefix")}</span>
              <strong className="mm-display">{guestName}</strong>
            </p>
          ) : null}
          <div className="mm-cover-actions">
            <GateOpenButton withMusic autoFocus className="iv-btn iv-btn--solid">
              {t("openInvitation")}
            </GateOpenButton>
            {trackKey !== "none" ? (
              <>
                <GateOpenButton withMusic={false} className="iv-textbtn">
                  {t("openWithoutMusic")}
                </GateOpenButton>
                <p className="mm-muted mm-note">{t("coverMusicNote")}</p>
              </>
            ) : null}
          </div>
        </GateCover>

        <GateContent>
          <Container>
            {isPreview ? <p className="mm-banner mm-label">{t("previewBanner")}</p> : null}
            {nodes}
            <footer className="mm-closing">
              <span className="mm-rule" aria-hidden="true" />
              <p className="mm-label">{t("closingTitle")}</p>
              <p className="mm-closing-names mm-display">
                {invitation.partnerAName}
                <br />
                &amp; {invitation.partnerBName}
              </p>
              <p className="mm-closing-body">{t("closingBody")}</p>
              {date ? <DateBlock date={date} className="mm-date mm-date--small" /> : null}
              {showWatermark ? (
                <p className="mm-watermark">{t("watermark", { brand: brand.name })}</p>
              ) : null}
            </footer>
          </Container>
        </GateContent>
      </InvitationGate>
    </div>
  );
}
export default MinimalisModernView;
