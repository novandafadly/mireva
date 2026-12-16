"use client";

import { useActionState, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { themeSchema } from "@/features/moodboard/palette";
import {
  getInvitationTemplate,
  INVITATION_TEMPLATE_LIST,
  isPremiumTemplate,
  type TemplateKey,
} from "@/invitation/templates";
import { instantToLocalInput } from "@/lib/dates";
import { can } from "@/lib/entitlements";
import {
  markGuestSent,
  saveInvitation,
  saveInvitationTheme,
  toggleMessageHidden,
  type InvitationActionState,
} from "./actions";
import type { InvitationSendGuest, OwnerInvitationData } from "./queries";
import { SEND_FILTERS, filterSendGuests, summarizeSend, type SendFilter } from "./send-filter";
import {
  buildWaShareUrl,
  moveSection,
  MUSIC_TRACK_KEYS,
  type InvitationSection,
  type MusicTrackKey,
} from "./schema";

const textareaClass =
  "min-h-24 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";
const selectClass =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function InvitationThemeForm({
  data,
  canEdit,
}: {
  data: OwnerInvitationData;
  canEdit: boolean;
}) {
  const t = useTranslations("invitation");
  const [state, action, pending] = useActionState<InvitationActionState, FormData>(
    saveInvitationTheme.bind(null, data.weddingId),
    {},
  );
  const template = getInvitationTemplate(data.templateKey);
  const current = themeSchema.safeParse(data.theme);
  const colors = current.success
    ? current.data
    : { accent: template.accent, accentSoft: template.accentSoft, pageBg: template.pageBg };
  const font = current.success ? (current.data.font ?? "") : "";
  const fields = [
    ["accent", "themeAccent"],
    ["accentSoft", "themeAccentSoft"],
    ["pageBg", "themePageBg"],
  ] as const;

  return (
    <form action={action} className="flex flex-col gap-4 rounded-xl border border-line bg-card p-5">
      <div className="flex flex-col gap-1">
        <h2 className="font-heading text-lg font-extrabold">{t("editor.themeTitle")}</h2>
        <p className="text-sm text-muted-foreground">{t("editor.themeLead")}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-4">
        {fields.map(([name, label]) => (
          <div key={name} className="flex flex-col gap-1.5">
            <Label htmlFor={`theme-${name}`}>{t(`editor.${label}`)}</Label>
            <input
              id={`theme-${name}`}
              name={name}
              type="color"
              defaultValue={colors[name]}
              disabled={!canEdit}
              className="h-11 w-full rounded-lg border border-input bg-card p-1"
            />
          </div>
        ))}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="theme-font">{t("editor.themeFont")}</Label>
          <select
            id="theme-font"
            name="font"
            defaultValue={font}
            disabled={!canEdit}
            className={selectClass}
          >
            <option value="">{t("editor.fontDefault")}</option>
            <option value="serif">{t("editor.fontSerif")}</option>
            <option value="sans">{t("editor.fontSans")}</option>
          </select>
        </div>
      </div>
      {state.error ? (
        <p role="alert" className="text-sm font-semibold text-soon">
          {t(`errors.${state.error}`)}
        </p>
      ) : null}
      {state.saved ? (
        <p role="status" className="text-sm font-semibold text-brand-text">
          {t("editor.themeSaved")}
        </p>
      ) : null}
      {canEdit ? (
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>
            {t("editor.themeSave")}
          </Button>
          <Button type="submit" name="intent" value="reset" variant="outline" disabled={pending}>
            {t("editor.themeReset")}
          </Button>
        </div>
      ) : null}
    </form>
  );
}

export function InvitationEditorForm({
  data,
  canEdit,
}: {
  data: OwnerInvitationData;
  canEdit: boolean;
}) {
  const t = useTranslations("invitation");
  const [sections, setSections] = useState<InvitationSection[]>(data.sections);
  const [templateKey, setTemplateKey] = useState<TemplateKey>(data.templateKey);
  const [state, action, pending] = useActionState<InvitationActionState, FormData>(
    saveInvitation.bind(null, data.weddingId),
    {},
  );

  function updateSection<T extends InvitationSection["type"]>(
    type: T,
    updater: (
      section: Extract<InvitationSection, { type: T }>,
    ) => Extract<InvitationSection, { type: T }>,
  ) {
    setSections((prev) =>
      prev.map((sec) =>
        sec.type === type ? updater(sec as Extract<InvitationSection, { type: T }>) : sec,
      ),
    );
  }

  const premiumAllowed = can(data.entitlements, "invitation.premium_templates");

  const hero = sections.find((s) => s.type === "hero")!;
  const couple = sections.find((s) => s.type === "couple")!;
  const story = sections.find((s) => s.type === "story")!;
  const schedule = sections.find((s) => s.type === "schedule")!;
  const gallery = sections.find((s) => s.type === "gallery")!;
  const envelope = sections.find((s) => s.type === "envelope")!;
  const music = sections.find((s) => s.type === "music")!;
  const messages = sections.find((s) => s.type === "messages")!;

  const primaryBank = envelope.data.bankAccounts[0] ?? {
    bankName: "",
    accountNumber: "",
    accountHolder: "",
  };

  return (
    <form action={action} className="flex flex-col gap-6">
      <input type="hidden" name="sectionsJson" value={JSON.stringify(sections)} />
      <input type="hidden" name="templateKey" value={templateKey} />

      <section className="flex flex-col gap-4 rounded-xl border border-line bg-card p-5">
        <h2 className="font-heading text-lg font-extrabold">{t("editor.basicTitle")}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="inv-slug">{t("editor.slug")}</Label>
            <Input
              id="inv-slug"
              name="slug"
              required
              minLength={3}
              maxLength={40}
              defaultValue={data.slug}
              disabled={!canEdit}
            />
            <p className="text-xs text-muted-foreground">{t("editor.slugHint")}</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="inv-status">{t("editor.status")}</Label>
            <select
              id="inv-status"
              name="status"
              defaultValue={data.status}
              disabled={!canEdit}
              className={selectClass}
            >
              <option value="draft">{t("statuses.draft")}</option>
              <option value="published">{t("statuses.published")}</option>
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="inv-deadline">{t("editor.rsvpDeadline")}</Label>
            <Input
              id="inv-deadline"
              name="rsvpDeadline"
              type="datetime-local"
              disabled={!canEdit}
              defaultValue={
                data.rsvpDeadline ? instantToLocalInput(data.rsvpDeadline, data.timezone) : ""
              }
            />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="inv-wa-template">{t("editor.waTemplate")}</Label>
            <textarea
              id="inv-wa-template"
              name="waMessageTemplate"
              maxLength={1000}
              disabled={!canEdit}
              defaultValue={data.waMessageTemplate}
              className={textareaClass}
            />
            <p className="text-xs text-muted-foreground">{t("editor.waTemplateHint")}</p>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-4 rounded-xl border border-line bg-card p-5">
        <h2 className="font-heading text-lg font-extrabold">{t("editor.templateTitle")}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {INVITATION_TEMPLATE_LIST.map((tpl) => {
            const selected = templateKey === tpl.key;
            const locked = isPremiumTemplate(tpl.key) && !premiumAllowed;
            return (
              <div key={tpl.key} className="flex flex-col gap-1.5">
                <button
                  type="button"
                  disabled={!canEdit || locked}
                  aria-pressed={selected}
                  onClick={() => setTemplateKey(tpl.key)}
                  className={`flex flex-col gap-2 rounded-xl border p-4 text-left transition ${
                    selected ? "border-primary ring-2 ring-primary/40" : "border-line"
                  }`}
                  style={{ backgroundColor: tpl.pageBg, color: tpl.textPrimary }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-heading font-extrabold">
                      {tpl.name}
                      {isPremiumTemplate(tpl.key) ? (
                        <span className="ml-2 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase">
                          {locked ? t("editor.premiumLocked") : t("editor.premium")}
                        </span>
                      ) : null}
                    </span>
                    <span
                      aria-hidden="true"
                      className="size-4 rounded-full border"
                      style={{ backgroundColor: tpl.accent, borderColor: tpl.border }}
                    />
                  </div>
                  <p className="text-xs" style={{ color: tpl.textMuted }}>
                    {tpl.description}
                  </p>
                </button>
                <a
                  href={`/app/w/${data.weddingId}/undangan/pratinjau?template=${tpl.key}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-medium text-brand-text underline underline-offset-4"
                >
                  {t("editor.tryTemplate", { name: tpl.name })}
                </a>
              </div>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-5 rounded-xl border border-line bg-card p-5">
        <h2 className="font-heading text-lg font-extrabold">{t("editor.sectionsTitle")}</h2>

        {/* Urutan blok: tombol naik/turun agar bisa dioperasikan dengan keyboard */}
        <div className="flex flex-col gap-2 rounded-lg border border-line bg-background p-4">
          <h3 className="text-sm font-semibold">{t("editor.orderTitle")}</h3>
          <p className="text-xs text-muted-foreground">{t("editor.orderHint")}</p>
          <ol className="flex flex-col gap-2">
            {sections.map((section, index) => (
              <li
                key={section.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3 py-2"
              >
                <span className="text-sm">
                  {index + 1}. {t(`sections.${section.type}`)}
                </span>
                <span className="flex items-center gap-2">
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={section.visible}
                      disabled={!canEdit}
                      onChange={(event) =>
                        setSections((prev) =>
                          prev.map((s) =>
                            s.id === section.id ? { ...s, visible: event.target.checked } : s,
                          ),
                        )
                      }
                    />
                    {t("editor.visible")}
                  </label>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!canEdit || index === 0}
                    aria-label={t("editor.moveUp", { name: t(`sections.${section.type}`) })}
                    onClick={() => setSections((prev) => moveSection(prev, section.id, -1))}
                  >
                    ↑
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!canEdit || index === sections.length - 1}
                    aria-label={t("editor.moveDown", { name: t(`sections.${section.type}`) })}
                    onClick={() => setSections((prev) => moveSection(prev, section.id, 1))}
                  >
                    ↓
                  </Button>
                </span>
              </li>
            ))}
          </ol>
        </div>

        {/* Hero */}
        <fieldset className="flex flex-col gap-3 rounded-lg border border-line bg-background p-4">
          <div className="flex items-center justify-between">
            <legend className="text-sm font-semibold">{t("sections.hero")}</legend>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={hero.visible}
                disabled={!canEdit}
                onChange={(e) =>
                  updateSection("hero", (s) => ({ ...s, visible: e.target.checked }))
                }
              />
              {t("editor.visible")}
            </label>
          </div>
          <Input
            value={hero.data.headline}
            disabled={!canEdit}
            placeholder={t("editor.headline")}
            aria-label={t("editor.headline")}
            onChange={(e) =>
              updateSection("hero", (s) => ({
                ...s,
                data: { ...s.data, headline: e.target.value },
              }))
            }
          />
          <textarea
            value={hero.data.subheadline}
            disabled={!canEdit}
            placeholder={t("editor.subheadline")}
            aria-label={t("editor.subheadline")}
            className={textareaClass}
            onChange={(e) =>
              updateSection("hero", (s) => ({
                ...s,
                data: { ...s.data, subheadline: e.target.value },
              }))
            }
          />
          <Input
            type="url"
            value={hero.data.coverImageUrl}
            disabled={!canEdit}
            placeholder={t("editor.coverImageUrl")}
            aria-label={t("editor.coverImageUrl")}
            onChange={(e) =>
              updateSection("hero", (s) => ({
                ...s,
                data: { ...s.data, coverImageUrl: e.target.value },
              }))
            }
          />
        </fieldset>

        {/* Couple */}
        <fieldset className="flex flex-col gap-3 rounded-lg border border-line bg-background p-4">
          <div className="flex items-center justify-between">
            <legend className="text-sm font-semibold">{t("sections.couple")}</legend>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={couple.visible}
                disabled={!canEdit}
                onChange={(e) =>
                  updateSection("couple", (s) => ({ ...s, visible: e.target.checked }))
                }
              />
              {t("editor.visible")}
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              value={couple.data.partnerAFullName}
              disabled={!canEdit}
              placeholder={t("editor.partnerA")}
              aria-label={t("editor.partnerA")}
              onChange={(e) =>
                updateSection("couple", (s) => ({
                  ...s,
                  data: { ...s.data, partnerAFullName: e.target.value },
                }))
              }
            />
            <Input
              value={couple.data.partnerAParents}
              disabled={!canEdit}
              placeholder={t("editor.partnerAParents")}
              aria-label={t("editor.partnerAParents")}
              onChange={(e) =>
                updateSection("couple", (s) => ({
                  ...s,
                  data: { ...s.data, partnerAParents: e.target.value },
                }))
              }
            />
            <Input
              value={couple.data.partnerBFullName}
              disabled={!canEdit}
              placeholder={t("editor.partnerB")}
              aria-label={t("editor.partnerB")}
              onChange={(e) =>
                updateSection("couple", (s) => ({
                  ...s,
                  data: { ...s.data, partnerBFullName: e.target.value },
                }))
              }
            />
            <Input
              value={couple.data.partnerBParents}
              disabled={!canEdit}
              placeholder={t("editor.partnerBParents")}
              aria-label={t("editor.partnerBParents")}
              onChange={(e) =>
                updateSection("couple", (s) => ({
                  ...s,
                  data: { ...s.data, partnerBParents: e.target.value },
                }))
              }
            />
            <Input
              type="url"
              value={couple.data.partnerAPhotoUrl}
              disabled={!canEdit}
              placeholder={t("editor.partnerAPhotoUrl")}
              aria-label={t("editor.partnerAPhotoUrl")}
              onChange={(e) =>
                updateSection("couple", (s) => ({
                  ...s,
                  data: { ...s.data, partnerAPhotoUrl: e.target.value },
                }))
              }
            />
            <Input
              type="url"
              value={couple.data.partnerBPhotoUrl}
              disabled={!canEdit}
              placeholder={t("editor.partnerBPhotoUrl")}
              aria-label={t("editor.partnerBPhotoUrl")}
              onChange={(e) =>
                updateSection("couple", (s) => ({
                  ...s,
                  data: { ...s.data, partnerBPhotoUrl: e.target.value },
                }))
              }
            />
          </div>
          <textarea
            value={couple.data.quote}
            disabled={!canEdit}
            placeholder={t("editor.quote")}
            aria-label={t("editor.quote")}
            className={textareaClass}
            onChange={(e) =>
              updateSection("couple", (s) => ({
                ...s,
                data: { ...s.data, quote: e.target.value },
              }))
            }
          />
        </fieldset>

        {/* Story */}
        <fieldset className="flex flex-col gap-3 rounded-lg border border-line bg-background p-4">
          <div className="flex items-center justify-between">
            <legend className="text-sm font-semibold">{t("sections.story")}</legend>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={story.visible}
                disabled={!canEdit}
                onChange={(e) =>
                  updateSection("story", (s) => ({ ...s, visible: e.target.checked }))
                }
              />
              {t("editor.visible")}
            </label>
          </div>
          <textarea
            value={story.data.body}
            disabled={!canEdit}
            placeholder={t("editor.storyBody")}
            aria-label={t("editor.storyBody")}
            className={textareaClass}
            onChange={(e) =>
              updateSection("story", (s) => ({
                ...s,
                data: { ...s.data, body: e.target.value },
              }))
            }
          />
        </fieldset>

        {/* Schedule & Messages toggles */}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex items-center justify-between rounded-lg border border-line bg-background p-4 text-sm font-medium">
            <span>{t("sections.schedule")}</span>
            <input
              type="checkbox"
              checked={schedule.visible}
              disabled={!canEdit}
              onChange={(e) =>
                updateSection("schedule", (s) => ({ ...s, visible: e.target.checked }))
              }
            />
          </label>
          <label className="flex items-center justify-between rounded-lg border border-line bg-background p-4 text-sm font-medium">
            <span>{t("sections.messages")}</span>
            <input
              type="checkbox"
              checked={messages.visible}
              disabled={!canEdit}
              onChange={(e) =>
                updateSection("messages", (s) => ({ ...s, visible: e.target.checked }))
              }
            />
          </label>
        </div>

        {/* Gallery */}
        <fieldset className="flex flex-col gap-3 rounded-lg border border-line bg-background p-4">
          <div className="flex items-center justify-between">
            <legend className="text-sm font-semibold">{t("sections.gallery")}</legend>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={gallery.visible}
                disabled={!canEdit}
                onChange={(e) =>
                  updateSection("gallery", (s) => ({ ...s, visible: e.target.checked }))
                }
              />
              {t("editor.visible")}
            </label>
          </div>
          <textarea
            value={gallery.data.imageUrls.join("\n")}
            disabled={!canEdit}
            placeholder={t("editor.galleryUrlsHint")}
            aria-label={t("editor.galleryUrlsHint")}
            className={textareaClass}
            onChange={(e) => {
              const urls = e.target.value
                .split("\n")
                .map((line) => line.trim())
                .filter(Boolean)
                .slice(0, 12);
              updateSection("gallery", (s) => ({
                ...s,
                data: { ...s.data, imageUrls: urls },
              }));
            }}
          />
        </fieldset>

        {/* Digital Envelope (display-only, D-022) */}
        <fieldset className="flex flex-col gap-3 rounded-lg border border-line bg-background p-4">
          <div className="flex items-center justify-between">
            <legend className="text-sm font-semibold">{t("sections.envelope")}</legend>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={envelope.visible}
                disabled={!canEdit}
                onChange={(e) =>
                  updateSection("envelope", (s) => ({ ...s, visible: e.target.checked }))
                }
              />
              {t("editor.visible")}
            </label>
          </div>
          <p className="text-xs text-muted-foreground">{t("editor.envelopeNote")}</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              value={primaryBank.bankName}
              disabled={!canEdit}
              placeholder={t("editor.bankName")}
              aria-label={t("editor.bankName")}
              onChange={(e) => {
                const next = { ...primaryBank, bankName: e.target.value };
                const list =
                  next.bankName || next.accountNumber || next.accountHolder ? [next] : [];
                updateSection("envelope", (s) => ({
                  ...s,
                  data: { ...s.data, bankAccounts: list },
                }));
              }}
            />
            <Input
              value={primaryBank.accountNumber}
              disabled={!canEdit}
              placeholder={t("editor.accountNumber")}
              aria-label={t("editor.accountNumber")}
              onChange={(e) => {
                const next = { ...primaryBank, accountNumber: e.target.value };
                const list =
                  next.bankName || next.accountNumber || next.accountHolder ? [next] : [];
                updateSection("envelope", (s) => ({
                  ...s,
                  data: { ...s.data, bankAccounts: list },
                }));
              }}
            />
            <Input
              value={primaryBank.accountHolder}
              disabled={!canEdit}
              placeholder={t("editor.accountHolder")}
              aria-label={t("editor.accountHolder")}
              onChange={(e) => {
                const next = { ...primaryBank, accountHolder: e.target.value };
                const list =
                  next.bankName || next.accountNumber || next.accountHolder ? [next] : [];
                updateSection("envelope", (s) => ({
                  ...s,
                  data: { ...s.data, bankAccounts: list },
                }));
              }}
            />
          </div>
          <Input
            type="url"
            value={envelope.data.qrisImageUrl}
            disabled={!canEdit}
            placeholder={t("editor.qrisImageUrl")}
            aria-label={t("editor.qrisImageUrl")}
            onChange={(e) =>
              updateSection("envelope", (s) => ({
                ...s,
                data: { ...s.data, qrisImageUrl: e.target.value },
              }))
            }
          />
        </fieldset>

        {/* Opt-in Music (D-014, DG-10) */}
        <fieldset className="flex flex-col gap-3 rounded-lg border border-line bg-background p-4">
          <div className="flex items-center justify-between">
            <legend className="text-sm font-semibold">{t("sections.music")}</legend>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={music.visible}
                disabled={!canEdit}
                onChange={(e) =>
                  updateSection("music", (s) => ({ ...s, visible: e.target.checked }))
                }
              />
              {t("editor.visible")}
            </label>
          </div>
          <p className="text-xs text-muted-foreground">{t("editor.musicHint")}</p>
          <select
            value={music.data.trackKey}
            disabled={!canEdit}
            aria-label={t("sections.music")}
            className={selectClass}
            onChange={(e) =>
              updateSection("music", (s) => ({
                ...s,
                data: { trackKey: e.target.value as MusicTrackKey },
              }))
            }
          >
            {MUSIC_TRACK_KEYS.map((track) => (
              <option key={track} value={track}>
                {t(`tracks.${track}`)}
              </option>
            ))}
          </select>
        </fieldset>
      </section>

      {state.error ? (
        <p role="alert" className="text-sm font-semibold text-soon">
          {t(`errors.${state.error}`)}
        </p>
      ) : null}
      {state.saved ? (
        <p role="status" className="text-sm font-semibold text-brand-text">
          {t("editor.saved")}
        </p>
      ) : null}

      {canEdit ? (
        <div>
          <Button type="submit" disabled={pending}>
            {t("editor.saveSubmit")}
          </Button>
        </div>
      ) : null}
    </form>
  );
}

export function MessageModerationRow({
  weddingId,
  message,
  canEdit,
}: {
  weddingId: string;
  message: { id: string; displayName: string; message: string; isHidden: boolean };
  canEdit: boolean;
}) {
  const t = useTranslations("invitation");
  const [state, action, pending] = useActionState<InvitationActionState>(
    toggleMessageHidden.bind(null, weddingId, message.id, !message.isHidden),
    {},
  );
  return (
    <li className="flex flex-col gap-2 rounded-lg border border-line bg-background p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">
            {message.displayName}{" "}
            {message.isHidden ? (
              <span className="text-xs font-normal text-muted-foreground">
                ({t("moderation.hidden")})
              </span>
            ) : null}
          </p>
          <p className="mt-0.5 text-sm whitespace-pre-line text-muted-foreground">
            {message.message}
          </p>
        </div>
        {canEdit ? (
          <form action={action}>
            <Button type="submit" variant="ghost" disabled={pending}>
              {message.isHidden ? t("moderation.show") : t("moderation.hide")}
            </Button>
          </form>
        ) : null}
      </div>
      {state.error ? (
        <p role="alert" className="text-xs font-semibold text-soon">
          {t(`errors.${state.error}`)}
        </p>
      ) : null}
    </li>
  );
}

export function SendGuestRow({
  weddingId,
  guest,
  origin,
  slug,
  waMessageTemplate,
}: {
  weddingId: string;
  guest: InvitationSendGuest;
  origin: string;
  slug: string;
  waMessageTemplate: string;
}) {
  const t = useTranslations("invitation");
  const tGuests = useTranslations("guests");
  const [copied, setCopied] = useState(false);
  const [marking, startMark] = useTransition();

  const inviteUrl = `${origin}/u/${slug}?to=${encodeURIComponent(guest.inviteToken)}`;
  const waUrl = buildWaShareUrl(guest.phoneNormalized, waMessageTemplate, guest.name, inviteUrl);

  function handleWaClick() {
    window.open(waUrl, "_blank", "noopener,noreferrer");
    startMark(async () => {
      await markGuestSent(weddingId, guest.id);
    });
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Abaikan bila clipboard ditolak browser.
    }
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-card p-4">
      <div className="flex flex-col gap-0.5">
        <p className="font-semibold">{guest.name}</p>
        <p className="text-xs text-muted-foreground">
          {guest.phoneNormalized ?? t("send.noPhone")} ·{" "}
          {tGuests(`statuses.${guest.status}` as "statuses.not_sent")}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" onClick={() => void handleCopy()}>
          {copied ? t("send.copied") : t("send.copyLink")}
        </Button>
        <Button type="button" disabled={marking} onClick={handleWaClick}>
          {t("send.openWa")}
        </Button>
      </div>
    </li>
  );
}

export function SendGuestList({
  weddingId,
  guests,
  origin,
  slug,
  waMessageTemplate,
}: {
  weddingId: string;
  guests: InvitationSendGuest[];
  origin: string;
  slug: string;
  waMessageTemplate: string;
}) {
  const t = useTranslations("invitation");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<SendFilter>("all");

  const summary = summarizeSend(guests);
  const visible = filterSendGuests(guests, { query, filter });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 rounded-xl border border-line bg-card p-4">
        <label htmlFor="send-progress" className="text-sm font-medium">
          {t("send.progress", { sent: summary.sent, total: summary.total })}
        </label>
        <progress
          id="send-progress"
          className="h-2 w-full"
          value={summary.sent}
          max={Math.max(summary.total, 1)}
        />
        <p className="text-xs text-muted-foreground">
          {t("send.progressDetail", { opened: summary.opened, responded: summary.responded })}
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-48 flex-1 flex-col gap-1.5">
          <Label htmlFor="send-search">{t("send.searchLabel")}</Label>
          <Input
            id="send-search"
            type="search"
            value={query}
            placeholder={t("send.searchPlaceholder")}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="send-filter">{t("send.filterLabel")}</Label>
          <select
            id="send-filter"
            value={filter}
            onChange={(event) => setFilter(event.target.value as SendFilter)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            {SEND_FILTERS.map((value) => (
              <option key={value} value={value}>
                {t(`send.filters.${value}`)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p role="status" className="text-xs text-muted-foreground">
        {t("send.showing", { shown: visible.length, total: guests.length })}
      </p>

      {visible.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-6 text-center text-muted-foreground">
          {t("send.noMatch")}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {visible.map((guest) => (
            <SendGuestRow
              key={guest.id}
              weddingId={weddingId}
              guest={guest}
              origin={origin}
              slug={slug}
              waMessageTemplate={waMessageTemplate}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
