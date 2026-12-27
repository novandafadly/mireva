"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { PublicEventSession, PublicGuestPersonalData } from "@/features/invitation/queries";
import {
  chooseAttending,
  chooseDeclined,
  choosePax,
  draftFor,
  draftsComplete,
  draftsToPayload,
  initialDrafts,
  reconcileDrafts,
  updateDraft,
  type SessionDraft,
} from "./rsvp-draft";
import type { InvitationTemplate } from "./templates";

async function buildQrCardDataUrl(
  qrDataUrl: string,
  guestName: string,
  weddingName: string | undefined,
  paxQuota: number,
  accent: string,
): Promise<string> {
  if (typeof document === "undefined") return qrDataUrl;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = 480;
        const h = 640;
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(qrDataUrl);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 6;
        ctx.strokeRect(18, 18, w - 36, h - 36);
        ctx.fillStyle = accent;
        ctx.textAlign = "center";
        ctx.font = "600 15px sans-serif";
        ctx.fillText((weddingName || "QR CHECK-IN").toUpperCase().slice(0, 36), w / 2, 64);
        ctx.fillStyle = "#1f161b";
        ctx.font = "700 26px serif";
        ctx.fillText(guestName.slice(0, 28), w / 2, 108);
        ctx.fillStyle = "#5c4d55";
        ctx.font = "400 14px sans-serif";
        ctx.fillText(`Kuota maks. ${paxQuota} orang`, w / 2, 136);
        ctx.drawImage(img, (w - 380) / 2, 160, 380, 380);
        ctx.fillStyle = "#5c4d55";
        ctx.font = "500 13px sans-serif";
        ctx.fillText("Tunjukkan kepada panitia di meja penerima tamu", w / 2, 584);
        resolve(canvas.toDataURL("image/png"));
      } catch {
        resolve(qrDataUrl);
      }
    };
    img.onerror = () => resolve(qrDataUrl);
    img.src = qrDataUrl;
  });
}

export function PublicGuestRsvpSlot({
  guest,
  weddingName,
  sessions,
  deadlinePassed,
  template,
}: {
  guest: PublicGuestPersonalData;
  weddingName?: string;
  sessions: PublicEventSession[];
  deadlinePassed: boolean;
  template: InvitationTemplate;
}) {
  const t = useTranslations("publicInvitation");
  const router = useRouter();
  const invitedSet = new Set(guest.invitedSessionIds);
  const invitedSessions = sessions.filter((s) => invitedSet.has(s.id));

  const [draftState, setDrafts] = useState<SessionDraft[]>(() =>
    initialDrafts(
      invitedSessions.map((session) => session.id),
      guest.rsvps,
    ),
  );
  // Draf selalu diselaraskan dengan daftar sesi terbaru menurut id, bukan urutan.
  const drafts = reconcileDrafts(
    draftState,
    invitedSessions.map((session) => session.id),
  );
  const [displayName, setDisplayName] = useState(guest.name);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [qrConfirmed, setQrConfirmed] = useState(false);
  const [qrToken, setQrToken] = useState<string | null>(guest.qrToken);
  const [qrState, setQrState] = useState<{ token: string; url: string } | null>(null);

  // Tandai undangan dibuka sekali saat tamu membuka tautan personal (?to=).
  useEffect(() => {
    void fetch("/api/public/opened", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: guest.inviteToken }),
    }).catch(() => {});
  }, [guest.inviteToken]);

  // Render QR dari `qr_token` (terpisah dari `invite_token`) hanya bila hadir >= 1 sesi.
  useEffect(() => {
    if (!qrToken) return;
    let active = true;
    // Pustaka QR dimuat saat dibutuhkan agar tidak membebani bundel undangan tamu lain.
    void import("qrcode")
      .then(({ default: QRCode }) => QRCode.toDataURL(qrToken, { width: 480, margin: 2 }))
      .then((rawUrl) =>
        buildQrCardDataUrl(
          rawUrl,
          displayName.trim() || guest.name,
          weddingName,
          guest.paxQuota,
          template.accent,
        ),
      )
      .then((url) => {
        if (active) setQrState({ token: qrToken, url });
      })
      .catch(() => {
        if (active) setQrState(null);
      });
    return () => {
      active = false;
    };
  }, [qrToken, displayName, guest.name, guest.paxQuota, weddingName, template.accent]);

  const qrDataUrl = qrToken && qrState?.token === qrToken ? qrState.url : null;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (drafts.length === 0) return;
    if (!draftsComplete(drafts)) {
      setErrorKey("incomplete");
      setSaved(false);
      return;
    }
    setSubmitting(true);
    setErrorKey(null);
    setSaved(false);
    try {
      const response = await fetch("/api/public/rsvp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          token: guest.inviteToken,
          responses: draftsToPayload(drafts),
          displayName: displayName.trim() || undefined,
          message: message.trim() || undefined,
        }),
      });
      const json = (await response.json()) as {
        ok?: boolean;
        qrToken?: string | null;
        error?: string;
      };
      if (!response.ok || !json.ok) {
        setErrorKey(json.error ?? "server_error");
      } else {
        setSaved(true);
        setQrToken(json.qrToken ?? null);
        setMessage("");
        router.refresh();
      }
    } catch {
      setErrorKey("server_error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="rsvp"
      aria-label={t("rsvpTitle")}
      style={{ backgroundColor: template.cardBg, borderColor: template.border }}
      className="flex flex-col gap-5 rounded-2xl border p-6 shadow-xs"
    >
      <div className="flex flex-col gap-1 text-center">
        <p style={{ color: template.textMuted }} className="text-xs uppercase tracking-widest">
          {t("greetingPrefix")}
        </p>
        <h2 className={`${template.fontClass} text-2xl font-semibold`}>{guest.name}</h2>
        <p style={{ color: template.textMuted }} className="text-sm">
          {t("quotaInfo", { pax: guest.paxQuota })}
        </p>
        <p style={{ color: template.textMuted }} className="text-xs">
          {t("personalNotice", { name: guest.name })}
        </p>
      </div>

      {invitedSessions.length === 0 ? (
        <p style={{ color: template.textMuted }} className="text-center text-sm">
          {t("noInvitedSessions")}
        </p>
      ) : deadlinePassed ? (
        <p style={{ color: template.textMuted }} className="text-center text-sm">
          {t("deadlinePassed")}
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-3">
            {invitedSessions.map((session) => {
              const draft = draftFor(drafts, session.id);
              if (!draft) return null;
              return (
                <fieldset
                  key={session.id}
                  style={{ borderColor: template.border }}
                  className="flex min-w-0 flex-col gap-2 rounded-xl border p-4"
                >
                  <legend className="px-1 font-semibold">{session.name}</legend>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex min-h-12 items-center gap-2 text-base">
                      <input
                        type="radio"
                        name={`rsvp-${session.id}`}
                        checked={draft.status === "attending"}
                        onChange={() => {
                          setErrorKey(null);
                          setDrafts((prev) =>
                            updateDraft(prev, session.id, (item) =>
                              chooseAttending(item, guest.paxQuota),
                            ),
                          );
                        }}
                      />
                      <span>{t("attending")}</span>
                    </label>
                    <label className="flex min-h-12 items-center gap-2 text-base">
                      <input
                        type="radio"
                        name={`rsvp-${session.id}`}
                        checked={draft.status === "declined"}
                        onChange={() => {
                          setErrorKey(null);
                          setDrafts((prev) => updateDraft(prev, session.id, chooseDeclined));
                        }}
                      />
                      <span>{t("declined")}</span>
                    </label>

                    {draft.status === "attending" && guest.paxQuota > 1 ? (
                      <label className="ml-auto flex min-h-12 items-center gap-2 text-base">
                        <span>{t("paxLabel")}</span>
                        <select
                          value={draft.paxCount > 0 ? String(draft.paxCount) : ""}
                          onChange={(event) => {
                            const count = Number(event.target.value);
                            setErrorKey(null);
                            setDrafts((prev) =>
                              updateDraft(prev, session.id, (item) =>
                                choosePax(item, count, guest.paxQuota),
                              ),
                            );
                          }}
                          style={{ borderColor: template.border }}
                          className="h-12 rounded-lg border bg-white px-2 text-base"
                        >
                          <option value="" disabled>
                            {t("paxChoose")}
                          </option>
                          {Array.from({ length: guest.paxQuota }, (_, n) => n + 1).map((n) => (
                            <option key={n} value={String(n)}>
                              {n}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : null}
                  </div>
                </fieldset>
              );
            })}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="rsvp-display-name" className="text-sm font-medium">
              {t("displayNameLabel")}
            </label>
            <input
              id="rsvp-display-name"
              type="text"
              maxLength={120}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              style={{ borderColor: template.border }}
              className="h-12 rounded-lg border bg-white px-3 text-base"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="rsvp-message" className="text-sm font-medium">
              {t("messageLabel")}
            </label>
            <textarea
              id="rsvp-message"
              maxLength={500}
              rows={3}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder={t("messagePlaceholder")}
              style={{ borderColor: template.border }}
              className="rounded-lg border bg-white p-3 text-base"
            />
          </div>

          {errorKey ? (
            <p role="alert" className="text-sm font-semibold text-red-700">
              {t(
                (errorKey === "incomplete"
                  ? "errors.incomplete"
                  : errorKey === "rsvp_deadline_passed"
                    ? "errors.deadline"
                    : errorKey === "rate_limited"
                      ? "errors.rateLimited"
                      : "errors.generic") as "errors.generic",
              )}
            </p>
          ) : null}
          {saved ? (
            <p role="status" style={{ color: template.accent }} className="text-sm font-semibold">
              {t("saved")}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            style={{ backgroundColor: template.accent }}
            className="min-h-12 rounded-lg px-4 py-2.5 text-base font-semibold text-white disabled:opacity-60"
          >
            {submitting ? t("submitting") : t("submit")}
          </button>
        </form>
      )}

      {qrDataUrl ? (
        <div
          data-rsvp-qr=""
          style={{ borderColor: template.border, backgroundColor: template.accentSoft }}
          className="flex flex-col items-center gap-2 rounded-xl border p-5 text-center"
        >
          <p className="text-sm font-semibold">{t("qrTitle")}</p>
          {qrConfirmed ? (
            <>
              <p style={{ color: template.textMuted }} className="text-xs">
                {t("qrHint")}
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrDataUrl}
                alt={t("qrAlt", { name: guest.name })}
                width={280}
                height={373}
                className="mt-1 h-auto w-full max-w-72 rounded-lg bg-white p-2"
              />
              <a
                href={qrDataUrl}
                download="qr-checkin.png"
                style={{ color: template.accent }}
                className="inline-flex min-h-11 items-center px-3 text-sm font-semibold underline"
              >
                {t("qrDownload")}
              </a>
              <p style={{ color: template.textMuted }} className="text-xs">
                {t("qrScreenshotHint")}
              </p>
            </>
          ) : (
            <>
              <p style={{ color: template.textMuted }} className="text-xs">
                {t("qrConfirmPrompt")}
              </p>
              <button
                type="button"
                onClick={() => setQrConfirmed(true)}
                style={{ backgroundColor: template.accent }}
                className="min-h-11 rounded-lg px-4 py-2.5 text-sm font-semibold text-white"
              >
                {t("qrConfirmButton", { name: guest.name })}
              </button>
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}
