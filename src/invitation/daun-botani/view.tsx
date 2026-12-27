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
  galleryColumns,
  initialOf,
  musicTrackOf,
  orderedSections,
} from "../shared/prepare";
import { resolveServerMusicAudioUrl } from "../catalog-audio.server";
import { QuoteLines } from "../shared/quote-lines";
import type { TemplateViewProps } from "../shared/types";
import "./botani.css";
import { botaniBody, botaniDisplay } from "./fonts";
import { RsvpJump } from "../shared/rsvp-jump";
import { ArchFrame, Sprig, SprigDivider } from "./ornaments";

function Portrait({
  name,
  initial,
  photoUrl,
  alt,
}: {
  name: string;
  initial: string;
  photoUrl: string;
  alt: string;
}) {
  if (!photoUrl) return <ArchFrame initial={initial} className="bt-arch" />;
  return (
    <div className="bt-arch bt-arch-photo" data-name={name}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photoUrl} alt={alt} width={480} height={600} loading="lazy" />
    </div>
  );
}

/**
 * Layout Daun Botani: satu kolom ala cetakan, cover pembuka, ritme bagian yang berganti
 * (pita gelap, kartu, teks lepas) dan gerak halus saat gulir. Model data, urutan dan
 * visibilitas blok editor, serta override tema pemilik sama dengan template lain.
 */
async function DaunBotaniView({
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
    "--bt-bg": template.pageBg,
    "--bt-card": template.cardBg,
    "--bt-ink": template.textPrimary,
    "--iv-muted": template.textMuted,
    "--bt-accent": template.accent,
    "--bt-soft": template.accentSoft,
    "--bt-line": template.border,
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
        <section key="rsvp" className="bt-section bt-rsvp bt-rise">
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
        <header key={section.id} className="bt-hero iv-band-dark">
          {section.data.coverImageUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={section.data.coverImageUrl}
                alt=""
                width={1200}
                height={1800}
                fetchPriority="high"
                className="bt-hero-media h-full w-full"
              />
              <div className="bt-hero-shade" />
            </>
          ) : null}
          <Sprig className="bt-hero-sprig -top-2 -left-8" />
          <Sprig mirrored className="bt-hero-sprig -right-8 top-24" />
          <div className="bt-hero-inner">
            <p className="iv-label iv-muted">{t("weddingOf")}</p>
            <h1 className="bt-names bt-display">
              <span>{invitation.partnerAName}</span> <span className="bt-amp">&amp;</span>{" "}
              <span>{invitation.partnerBName}</span>
            </h1>
            <div>
              {dateLabel ? <p className="text-lg">{dateLabel}</p> : null}
              {customHeadline ? (
                <p className="bt-display iv-muted mt-1 text-xl italic">{customHeadline}</p>
              ) : null}
              {section.data.subheadline ? (
                <p className="iv-muted mt-3 max-w-sm">{section.data.subheadline}</p>
              ) : null}
              {guestSlot ? <RsvpJump label={t("rsvpJump")} template={template} /> : null}
            </div>
            <p className="bt-scroll-cue iv-label iv-muted">{t("scrollHint")}</p>
          </div>
        </header>,
      );
      if (countdownTarget) {
        nodes.push(
          <section
            key="countdown"
            className="bt-section iv-band-dark bt-rise"
            style={{ paddingBlock: "3rem" }}
          >
            <h2 className="iv-label iv-muted mb-5 text-center">{t("countdownTitle")}</h2>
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
      if (section.data.quote) {
        nodes.push(
          <section key={`${section.id}-quote`} className="bt-section bt-rise">
            <QuoteLines text={section.data.quote} className="bt-quote bt-display" />
          </section>,
        );
      }
      nodes.push(
        <section key={section.id} className="bt-section pt-0">
          <div className="bt-rise">
            <SprigDivider className="mx-auto mb-12 w-44 text-(--bt-accent)" />
          </div>
          {[
            {
              name: nameA,
              parents: section.data.partnerAParents,
              initial: initialOf(nameA),
              photoUrl: section.data.partnerAPhotoUrl,
            },
            {
              name: nameB,
              parents: section.data.partnerBParents,
              initial: initialOf(nameB),
              photoUrl: section.data.partnerBPhotoUrl,
            },
          ].map((partner, i) => (
            <div key={i} className="bt-partner bt-rise">
              <Portrait
                name={partner.name}
                initial={partner.initial}
                photoUrl={partner.photoUrl}
                alt={t("partnerPhotoAlt", { name: partner.name })}
              />
              <div>
                <h2 className="bt-partner-name bt-display">{partner.name}</h2>
                {partner.parents ? <p className="iv-muted mt-2">{partner.parents}</p> : null}
              </div>
            </div>
          ))}
        </section>,
      );
      return;
    }

    if (section.type === "story" && section.data.body) {
      nodes.push(
        <section
          key={section.id}
          className="bt-section bt-story"
          style={{ background: "var(--bt-card)" }}
        >
          <div className="bt-rise">
            <h2 className="bt-h2 bt-display mb-6">{section.data.title}</h2>
            <p className="whitespace-pre-line">{section.data.body}</p>
          </div>
        </section>,
      );
      return;
    }

    if (section.type === "schedule" && invitation.sessions.length > 0) {
      nodes.push(
        <section key={section.id} className="bt-section">
          <div className="bt-rise mb-8">
            <h2 className="bt-h2 bt-display">{section.data.title}</h2>
            {section.data.intro ? <p className="iv-muted mt-2">{section.data.intro}</p> : null}
          </div>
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
              <article key={session.id} className="bt-event bt-rise">
                <div className="bt-event-date" aria-hidden={parts ? undefined : true}>
                  {parts ? (
                    <>
                      <span className="iv-label text-[0.65rem]">{parts.weekday}</span>
                      <span className="bt-event-day">{parts.day}</span>
                      <span className="iv-label text-[0.65rem]">
                        {parts.month} {parts.year}
                      </span>
                    </>
                  ) : null}
                </div>
                <div className="bt-event-body">
                  <h3 className="bt-event-title bt-display">{session.name}</h3>
                  {startClock ? (
                    <p className="font-medium text-(--bt-accent)">
                      {startClock && endClock ? `${startClock} – ${endClock}` : startClock}
                    </p>
                  ) : null}
                  {session.venueName ? <p className="font-medium">{session.venueName}</p> : null}
                  {session.venueAddress ? (
                    <p className="iv-muted text-sm">{session.venueAddress}</p>
                  ) : null}
                  {session.venueName || session.venueAddress || session.mapsUrl ? (
                    <div className="iv-session-actions mt-3 justify-start">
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
              </article>
            );
          })}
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
        <section key={section.id} className="bt-section" style={{ background: "var(--bt-card)" }}>
          <h2 className="bt-h2 bt-display bt-rise mb-8 text-center">{section.data.title}</h2>
          <LightboxGroup
            images={lightboxImages}
            labels={{
              close: t("lightboxClose"),
              prev: t("lightboxPrev"),
              next: t("lightboxNext"),
            }}
          >
            <div className="bt-gallery bt-rise">
              {columns.map((column, colIndex) => (
                <div key={colIndex}>
                  {column.map((item) => (
                    <LightboxTrigger
                      key={item.n}
                      index={item.n - 1}
                      label={t("lightboxOpen", { n: item.n })}
                    >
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
        <section key={section.id} className="bt-section bt-gift">
          <div className="bt-rise text-center">
            <SprigDivider className="mx-auto mb-6 w-36 text-(--bt-accent)" />
            <h2 className="bt-h2 bt-display">{section.data.title}</h2>
            {section.data.note ? (
              <p className="iv-muted mx-auto mt-3 mb-8 max-w-sm">{section.data.note}</p>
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
        <section key={section.id} className="bt-section">
          <h2 className="bt-h2 bt-display bt-rise mb-6">{section.data.title}</h2>
          {hasStats ? (
            <dl className="bt-stats bt-rise" aria-label={t("statsTitle")}>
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
      <section key="rsvp" className="bt-section bt-rsvp bt-rise">
        {guestSlot}
      </section>,
    );
  }

  const Container = isPreview ? "div" : "main";
  const names = `${invitation.partnerAName} & ${invitation.partnerBName}`;

  return (
    <div
      className={`bt-root ${botaniDisplay.variable} ${botaniBody.variable} ${ivArabic.variable}`}
      data-heading={template.fontClass === "font-sans" ? "sans" : "serif"}
      style={style}
    >
      <InvitationGate
        className="bt-col"
        trackKey={trackKey}
        musicAudioUrl={resolveServerMusicAudioUrl(invitation.sections)}
        accent={template.accent}
        startOpen={isPreview && !previewCover}
        storageKey={isPreview ? undefined : `iv-open:${invitation.slug}`}
        musicPlayLabel={t("musicPlay")}
        musicMuteLabel={t("musicMute")}
      >
        <GateCover className="bt-cover iv-band-dark" ariaLabel={t("weddingOf")}>
          <Sprig className="absolute -top-4 -left-6 w-44 opacity-45" />
          <Sprig mirrored className="absolute -right-6 -bottom-4 w-44 rotate-180 opacity-45" />
          <p className="iv-label iv-muted relative">{t("weddingOf")}</p>
          {coverImageUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={coverImageUrl}
              alt=""
              width={96}
              height={96}
              className="iv-cover-thumb relative"
            />
          ) : null}
          <p className="bt-cover-names bt-display relative">{names}</p>
          {dateLabel ? <p className="iv-muted relative text-base">{dateLabel}</p> : null}
          {guestName ? (
            <div className="bt-cover-guest relative">
              <span className="iv-muted text-sm">{t("greetingPrefix")}</span>
              <strong>{guestName}</strong>
            </div>
          ) : (
            <div className="h-8" />
          )}
          <GateOpenButton withMusic autoFocus className="iv-btn iv-btn--solid relative">
            {t("openInvitation")}
          </GateOpenButton>
          {trackKey !== "none" ? (
            <div className="relative mt-3 flex flex-col items-center">
              <GateOpenButton withMusic={false} className="iv-textbtn">
                {t("openWithoutMusic")}
              </GateOpenButton>
              <p className="iv-muted mt-1 max-w-64 text-xs">{t("coverMusicNote")}</p>
            </div>
          ) : null}
        </GateCover>

        <GateContent>
          <Container>
            {isPreview ? (
              <p className="iv-label bg-(--bt-soft) px-4 py-2.5 text-center text-(--bt-accent)">
                {t("previewBanner")}
              </p>
            ) : null}
            {nodes}
            <section className="bt-section iv-band-dark bt-rise text-center">
              <SprigDivider className="mx-auto mb-6 w-40 text-(--bt-soft)" />
              <h2 className="bt-h2 bt-display">{t("closingTitle")}</h2>
              <p className="iv-muted mx-auto mt-3 max-w-xs">{t("closingBody")}</p>
              <p className="bt-display mt-8 text-3xl italic">
                {invitation.partnerAName} &amp; {invitation.partnerBName}
              </p>
              {showWatermark ? (
                <p className="iv-muted mt-10 text-xs">{t("watermark", { brand: brand.name })}</p>
              ) : null}
            </section>
          </Container>
        </GateContent>
      </InvitationGate>
    </div>
  );
}
export default DaunBotaniView;
