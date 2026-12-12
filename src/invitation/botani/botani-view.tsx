import type { CSSProperties, ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import type { PublicInvitationData } from "@/features/invitation/queries";
import { visibleSections } from "@/features/invitation/schema";
import { formatClock } from "@/lib/dates";
import { hasWatermark } from "@/lib/entitlements";
import type { InvitationTemplate } from "../templates";
import "./botani.css";
import { Countdown } from "./countdown";
import { botaniBody, botaniDisplay } from "./fonts";
import { GiftToggle } from "./gift";
import { Guestbook } from "./guestbook";
import { ArchFrame, Sprig, SprigDivider } from "./ornaments";
import { InvitationShell } from "./shell";

function initialOf(name: string): string {
  return Array.from(name.trim())[0]?.toUpperCase() ?? "";
}

/** `date_start` datang sebagai tanggal ISO (YYYY-MM-DD); tamu membacanya sebagai "12 Juni 2027". */
function formatLongDate(value: string | null, timezone: string): string | null {
  if (!value) return null;
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: timezone,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function dateParts(iso: string, timezone: string) {
  const date = new Date(iso);
  const pick = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("id-ID", { timeZone: timezone, ...options }).format(date);
  return {
    day: pick({ day: "numeric" }),
    month: pick({ month: "long" }),
    year: pick({ year: "numeric" }),
    weekday: pick({ weekday: "long" }),
  };
}

/**
 * Layout Daun Botani: satu kolom ala cetakan, pembuka bergaya cover, ritme bagian berganti
 * (pita gelap, kartu, teks lepas) dan gerak halus saat gulir. Model data sama dengan renderer lain.
 */
export async function BotaniView({
  invitation,
  template,
  guestName,
  guestSlot,
  isPreview,
}: {
  invitation: PublicInvitationData;
  template: InvitationTemplate;
  guestName: string | null;
  guestSlot?: ReactNode;
  isPreview: boolean;
}) {
  const t = await getTranslations("publicInvitation");
  const showWatermark = hasWatermark(invitation.entitlements);

  const musicSection = invitation.sections.find(
    (section) => section.type === "music" && section.visible,
  );
  const trackKey =
    musicSection && musicSection.type === "music" ? musicSection.data.trackKey : "none";

  const dateLabel = formatLongDate(invitation.dateStart, invitation.timezone);
  const firstSessionStart =
    invitation.sessions.find((session) => session.startsAt)?.startsAt ?? null;

  const style = {
    "--bt-bg": template.pageBg,
    "--bt-card": template.cardBg,
    "--bt-ink": template.textPrimary,
    "--bt-muted": template.textMuted,
    "--bt-accent": template.accent,
    "--bt-soft": template.accentSoft,
    "--bt-line": template.border,
  } as CSSProperties;

  const sections = visibleSections(invitation.sections).filter(
    (section) => section.type !== "music",
  );
  const messagesIndex = sections.findIndex((section) => section.type === "messages");

  const nodes: ReactNode[] = [];
  sections.forEach((section, index) => {
    if (index === messagesIndex && guestSlot) {
      nodes.push(
        <section key="rsvp" className="bt-section bt-rsvp bt-rise">
          {guestSlot}
        </section>,
      );
    }

    if (section.type === "hero") {
      const customHeadline =
        section.data.headline && section.data.headline !== invitation.displayName
          ? section.data.headline
          : null;
      nodes.push(
        <header key={section.id} className="bt-hero bt-band-dark">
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
            <p className="bt-label bt-muted">{t("weddingOf")}</p>
            <h1 className="bt-names bt-display">
              <span>{invitation.partnerAName}</span> <span className="bt-amp">&amp;</span>{" "}
              <span>{invitation.partnerBName}</span>
            </h1>
            <div>
              {dateLabel ? <p className="text-lg">{dateLabel}</p> : null}
              {customHeadline ? (
                <p className="bt-display bt-muted mt-1 text-xl italic">{customHeadline}</p>
              ) : null}
              {section.data.subheadline ? (
                <p className="bt-muted mt-3 max-w-sm">{section.data.subheadline}</p>
              ) : null}
            </div>
            <p className="bt-scroll-cue bt-label bt-muted">{t("scrollHint")}</p>
          </div>
        </header>,
      );
      if (firstSessionStart) {
        nodes.push(
          <section
            key="countdown"
            className="bt-section bt-band-dark bt-rise"
            style={{ paddingBlock: "3rem" }}
          >
            <h2 className="bt-label bt-muted mb-5 text-center">{t("countdownTitle")}</h2>
            <Countdown
              targetIso={firstSessionStart}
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
            <blockquote className="bt-quote bt-display">{section.data.quote}</blockquote>
          </section>,
        );
      }
      nodes.push(
        <section key={section.id} className="bt-section pt-0">
          <div className="bt-rise">
            <SprigDivider className="mx-auto mb-12 w-44 text-(--bt-accent)" />
          </div>
          {[
            { name: nameA, parents: section.data.partnerAParents, initial: initialOf(nameA) },
            { name: nameB, parents: section.data.partnerBParents, initial: initialOf(nameB) },
          ].map((partner) => (
            <div key={partner.name} className="bt-partner bt-rise">
              <ArchFrame initial={partner.initial} className="bt-arch" />
              <div>
                <h2 className="bt-partner-name bt-display">{partner.name}</h2>
                {partner.parents ? <p className="bt-muted mt-2">{partner.parents}</p> : null}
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

    if (section.type === "schedule") {
      nodes.push(
        <section key={section.id} className="bt-section">
          <div className="bt-rise mb-8">
            <h2 className="bt-h2 bt-display">{section.data.title}</h2>
            {section.data.intro ? <p className="bt-muted mt-2">{section.data.intro}</p> : null}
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
                      <span className="bt-label text-[0.65rem]">{parts.weekday}</span>
                      <span className="bt-event-day">{parts.day}</span>
                      <span className="bt-label text-[0.65rem]">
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
                    <p className="bt-muted text-sm">{session.venueAddress}</p>
                  ) : null}
                  {session.mapsUrl ? (
                    <a
                      href={session.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bt-btn mt-3 self-start"
                    >
                      {t("openMaps")}
                    </a>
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
      const shapes = ["tall", "square", "portrait"] as const;
      const columns: { url: string; shape: (typeof shapes)[number]; n: number }[][] = [[], []];
      section.data.imageUrls.forEach((url, i) => {
        columns[i % 2]!.push({
          url,
          shape: shapes[(i + Math.floor(i / 2)) % shapes.length]!,
          n: i + 1,
        });
      });
      nodes.push(
        <section key={section.id} className="bt-section" style={{ background: "var(--bt-card)" }}>
          <h2 className="bt-h2 bt-display bt-rise mb-8 text-center">{section.data.title}</h2>
          <div className="bt-gallery bt-rise">
            {columns.map((column, colIndex) => (
              <div key={colIndex}>
                {column.map((item) => (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    key={item.n}
                    src={item.url}
                    alt={`${section.data.title} ${item.n}`}
                    width={600}
                    height={800}
                    loading="lazy"
                    data-shape={item.shape}
                  />
                ))}
              </div>
            ))}
          </div>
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
              <p className="bt-muted mx-auto mt-3 mb-8 max-w-sm">{section.data.note}</p>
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

  return (
    <div
      className={`bt-root ${botaniDisplay.variable} ${botaniBody.variable}`}
      data-heading={template.fontClass === "font-sans" ? "sans" : "serif"}
      style={style}
    >
      <InvitationShell
        names={`${invitation.partnerAName} & ${invitation.partnerBName}`}
        dateLabel={dateLabel}
        guestName={guestName}
        trackKey={trackKey}
        accent={template.accent}
        startOpen={isPreview}
        labels={{
          weddingOf: t("weddingOf"),
          greetingPrefix: t("greetingPrefix"),
          open: t("openInvitation"),
          openWithoutMusic: t("openWithoutMusic"),
          musicNote: t("coverMusicNote"),
          musicPlay: t("musicPlay"),
          musicMute: t("musicMute"),
        }}
      >
        <Container>
          {isPreview ? (
            <p className="bt-label bg-(--bt-soft) px-4 py-2.5 text-center text-(--bt-accent)">
              {t("previewBanner")}
            </p>
          ) : null}
          {nodes}
          <section className="bt-section bt-band-dark bt-rise text-center">
            <SprigDivider className="mx-auto mb-6 w-40 text-(--bt-soft)" />
            <h2 className="bt-h2 bt-display">{t("closingTitle")}</h2>
            <p className="bt-muted mx-auto mt-3 max-w-xs">{t("closingBody")}</p>
            <p className="bt-display mt-8 text-3xl italic">
              {invitation.partnerAName} &amp; {invitation.partnerBName}
            </p>
            {showWatermark ? (
              <p className="bt-muted mt-10 text-xs">{t("watermark", { brand: brand.name })}</p>
            ) : null}
          </section>
        </Container>
      </InvitationShell>
    </div>
  );
}
