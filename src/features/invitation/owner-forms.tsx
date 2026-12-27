"use client";

import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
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
  saveInvitation,
  saveInvitationTheme,
  setGuestSentStatus,
  toggleMessageHidden,
  type InvitationActionState,
} from "./actions";
import { InvitationGalleryUploadField, InvitationImageUploadField } from "./media-upload";
import { InvitationMusicExtras } from "./music-upload-field";
import type { InvitationSendGuest, OwnerInvitationData } from "./queries";
import {
  buildGuestMessageVars,
  filterSendGuests,
  resolveSendTemplate,
  SEND_FILTERS,
  summarizeSend,
  type SendFilter,
} from "./send-filter";
import {
  buildWaShareUrl,
  DEFAULT_WA_FOLLOWUP_TEMPLATE,
  DEFAULT_WA_TEMPLATE,
  formatWaMessage,
  moveSection,
  MUSIC_TRACK_KEYS,
  type InvitationSection,
  type MusicTrackKey,
} from "./schema";
import { submitWithoutReset } from "@/lib/form-submit";
import { publishWarnings } from "./publish-check";
import { guardNetwork, type NetworkAware } from "@/lib/network-guard";
import { NetworkNotice } from "@/components/network-notice";

const textareaClass =
  "min-h-24 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";
const selectClass =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function InvitationThemeForm({
  data,
  canEdit,
  onSaved,
}: {
  data: OwnerInvitationData;
  canEdit: boolean;
  onSaved?: (result: InvitationActionState) => void;
}) {
  const t = useTranslations("invitation");
  const [state, action, pending] = useActionState<InvitationActionState, FormData>(
    async (prev: InvitationActionState, formData: FormData) => {
      const result = await saveInvitationTheme(data.weddingId, prev, formData);
      if (result.saved) onSaved?.(result);
      return result;
    },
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
    <form
      action={action}
      className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5"
    >
      <div className="flex flex-col gap-1">
        <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
          {t("editor.themeTitle")}
        </h2>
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

function normalizeSectionsJson(sections: InvitationSection[]): string {
  return JSON.stringify(
    sections.map((section) =>
      section.type === "envelope"
        ? {
            ...section,
            data: {
              ...section.data,
              bankAccounts: section.data.bankAccounts.filter(
                (row) =>
                  row.bankName.trim() || row.accountNumber.trim() || row.accountHolder.trim(),
              ),
            },
          }
        : section,
    ),
  );
}

export function InvitationEditorForm({
  data,
  canEdit,
  controlledTemplateKey,
  onTemplateKeyChange,
  onSectionsChange,
  formId,
  hideTemplatePicker = false,
  onDirtyChange,
  knownVersion,
  onKnownVersionChange,
  availableCatalogTracks = [],
}: {
  data: OwnerInvitationData;
  canEdit: boolean;
  /** Versi undangan bersama (Studio): simpan tema dan simpan isi memakai urutan versi yang sama. */
  knownVersion?: string | null;
  onKnownVersionChange?: (version: string | null) => void;
  controlledTemplateKey?: TemplateKey;
  onTemplateKeyChange?: (key: TemplateKey) => void;
  onSectionsChange?: (sections: InvitationSection[]) => void;
  formId?: string;
  hideTemplatePicker?: boolean;
  onDirtyChange?: (dirty: boolean) => void;
  availableCatalogTracks?: readonly MusicTrackKey[];
}) {
  const t = useTranslations("invitation");
  const [sections, setSections] = useState<InvitationSection[]>(data.sections);
  const [internalTemplateKey, setInternalTemplateKey] = useState<TemplateKey>(data.templateKey);
  const [basicDirty, setBasicDirty] = useState(false);
  const [statusValue, setStatusValue] = useState<string>(data.status);
  const [slugValue, setSlugValue] = useState<string>(data.slug);
  // Versi undangan yang sedang dilihat; diperbarui dari hasil simpan sendiri.
  const [internalVersion, setInternalVersion] = useState<string | null>(data.updatedAt);
  const knownUpdatedAt = knownVersion !== undefined ? knownVersion : internalVersion;
  const setKnownUpdatedAt = (version: string | null) => {
    setInternalVersion(version);
    onKnownVersionChange?.(version);
  };
  const templateKey = controlledTemplateKey ?? internalTemplateKey;
  const setTemplateKey = (key: TemplateKey) => {
    setInternalTemplateKey(key);
    onTemplateKeyChange?.(key);
  };
  const [state, action, pending] = useActionState<NetworkAware<InvitationActionState>, FormData>(
    guardNetwork(async (prev: InvitationActionState, formData: FormData) => {
      const result = await saveInvitation(data.weddingId, prev, formData);
      if (result.saved) {
        setBasicDirty(false);
        if (result.updatedAt) setKnownUpdatedAt(result.updatedAt);
      }
      return result;
    }),
    {},
  );

  function updateSection<T extends InvitationSection["type"]>(
    type: T,
    updater: (
      section: Extract<InvitationSection, { type: T }>,
    ) => Extract<InvitationSection, { type: T }>,
  ) {
    setSections((prev) => {
      const next = prev.map((sec) =>
        sec.type === type ? updater(sec as Extract<InvitationSection, { type: T }>) : sec,
      );
      onSectionsChange?.(next);
      return next;
    });
  }

  const premiumAllowed = can(data.entitlements, "invitation.premium_templates");

  const warnings = publishWarnings({
    dateStart: data.dateStart,
    timezone: data.timezone,
    sessions: data.sessions,
  });
  const publishingNow = statusValue === "published" && data.status !== "published";
  const slugChangedAfterSend =
    data.sentGuestCount > 0 && data.exists && slugValue.trim().toLowerCase() !== data.slug;

  const hero = sections.find((s) => s.type === "hero")!;
  const couple = sections.find((s) => s.type === "couple")!;
  const story = sections.find((s) => s.type === "story")!;
  const schedule = sections.find((s) => s.type === "schedule")!;
  const gallery = sections.find((s) => s.type === "gallery")!;
  const envelope = sections.find((s) => s.type === "envelope")!;
  const music = sections.find((s) => s.type === "music")!;
  const messages = sections.find((s) => s.type === "messages")!;

  const bankAccounts = envelope.data.bankAccounts;
  const savedSectionsJson = useMemo(() => normalizeSectionsJson(data.sections), [data.sections]);
  const serializedSections = useMemo(() => normalizeSectionsJson(sections), [sections]);
  const isDirty =
    canEdit &&
    (basicDirty || serializedSections !== savedSectionsJson || templateKey !== data.templateKey);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  return (
    <form
      id={formId}
      onSubmit={(event) => {
        // Peringatan sebelum terbit atau ganti alamat; pemilik tetap boleh melanjutkan.
        if (publishingNow && warnings.length > 0 && !window.confirm(t("editor.publishConfirm"))) {
          event.preventDefault();
          return;
        }
        if (slugChangedAfterSend && !window.confirm(t("editor.slugChangeConfirm"))) {
          event.preventDefault();
          return;
        }
        submitWithoutReset(action)(event);
      }}
      onChange={(event) => {
        const target = event.target as HTMLElement | null;
        if (
          target instanceof HTMLInputElement ||
          target instanceof HTMLSelectElement ||
          target instanceof HTMLTextAreaElement
        ) {
          if (["slug", "status", "rsvpDeadline", "waMessageTemplate"].includes(target.name)) {
            setBasicDirty(true);
          }
          if (target.name === "status") setStatusValue(target.value);
          if (target.name === "slug") setSlugValue(target.value);
        }
      }}
      className="flex flex-col gap-6"
    >
      <input type="hidden" name="sectionsJson" value={serializedSections} />
      <input type="hidden" name="expectedUpdatedAt" value={knownUpdatedAt ?? ""} />
      <input type="hidden" name="templateKey" value={templateKey} />

      <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
        <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
          {t("editor.basicTitle")}
        </h2>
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
            {slugChangedAfterSend ? (
              <p role="alert" className="text-xs font-semibold text-soon">
                {t("editor.slugChangeWarning", { count: data.sentGuestCount })}
              </p>
            ) : null}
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
            {publishingNow && warnings.length > 0 ? (
              <div role="status" className="rounded-xl bg-soon-wash px-3.5 py-3 text-xs text-soon">
                <p className="font-semibold">{t("editor.publishWarningsTitle")}</p>
                <ul className="mt-1 list-disc pl-4">
                  {warnings.map((warning) => (
                    <li key={warning}>{t(`editor.publishWarnings.${warning}`)}</li>
                  ))}
                </ul>
              </div>
            ) : null}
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
            <p className="text-xs text-muted-foreground">
              {String(t.raw("editor.waTemplateHint"))}
            </p>
            {canEdit && data.waMessageTemplate !== DEFAULT_WA_TEMPLATE ? (
              <div className="flex flex-col items-start gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const field = document.getElementById("inv-wa-template");
                    if (!(field instanceof HTMLTextAreaElement)) return;
                    const setter = Object.getOwnPropertyDescriptor(
                      HTMLTextAreaElement.prototype,
                      "value",
                    )?.set;
                    setter?.call(field, DEFAULT_WA_TEMPLATE);
                    field.dispatchEvent(new Event("input", { bubbles: true }));
                  }}
                >
                  {t("editor.waTemplateUseLatest")}
                </Button>
                <p className="text-xs text-muted-foreground">
                  {t("editor.waTemplateUseLatestHint")}
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {!hideTemplatePicker ? (
        <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
          <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
            {t("editor.templateTitle")}
          </h2>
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
                      selected ? "border-foreground ring-2 ring-lime" : "border-border"
                    }`}
                    style={{ backgroundColor: tpl.pageBg, color: tpl.textPrimary }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-heading text-xl font-normal">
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
                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href={`/app/w/${data.weddingId}/undangan/pratinjau?template=${tpl.key}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-medium text-brand-text underline underline-offset-4"
                    >
                      {t("editor.tryTemplate", { name: tpl.name })}
                    </a>
                    {locked ? (
                      <Link
                        href={`/app/w/${data.weddingId}/pengaturan/paket`}
                        className="text-xs font-semibold text-brand-text underline underline-offset-4"
                      >
                        {t("editor.upgradeTemplate")}
                      </Link>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="flex flex-col gap-5 rounded-xl border border-border bg-card p-5">
        <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
          {t("editor.sectionsTitle")}
        </h2>

        {/* Urutan blok: tombol naik/turun agar bisa dioperasikan dengan keyboard */}
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-background p-4">
          <h3 className="text-sm font-semibold">{t("editor.orderTitle")}</h3>
          <p className="text-xs text-muted-foreground">{t("editor.orderHint")}</p>
          <ol className="flex flex-col gap-2">
            {sections.map((section, index) => (
              <li
                key={section.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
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
                      onChange={(event) => {
                        const next = sections.map((s) =>
                          s.id === section.id ? { ...s, visible: event.target.checked } : s,
                        );
                        setSections(next);
                        onSectionsChange?.(next);
                      }}
                    />
                    {t("editor.visible")}
                  </label>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!canEdit || index === 0}
                    aria-label={t("editor.moveUp", { name: t(`sections.${section.type}`) })}
                    onClick={() => {
                      const next = moveSection(sections, section.id, -1);
                      setSections(next);
                      onSectionsChange?.(next);
                    }}
                  >
                    ↑
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!canEdit || index === sections.length - 1}
                    aria-label={t("editor.moveDown", { name: t(`sections.${section.type}`) })}
                    onClick={() => {
                      const next = moveSection(sections, section.id, 1);
                      setSections(next);
                      onSectionsChange?.(next);
                    }}
                  >
                    ↓
                  </Button>
                </span>
              </li>
            ))}
          </ol>
        </div>

        {/* Hero */}
        <fieldset className="flex flex-col gap-3 rounded-lg border border-border bg-background p-4">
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
          <InvitationImageUploadField
            weddingId={data.weddingId}
            slot="cover"
            label={t("editor.coverImageLabel")}
            urlValue={hero.data.coverImageUrl}
            urlPlaceholder={t("editor.coverImageUrl")}
            canEdit={canEdit}
            onChange={(url) =>
              updateSection("hero", (s) => ({
                ...s,
                data: { ...s.data, coverImageUrl: url },
              }))
            }
          />
        </fieldset>

        {/* Couple */}
        <fieldset className="flex flex-col gap-3 rounded-lg border border-border bg-background p-4">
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
            <InvitationImageUploadField
              weddingId={data.weddingId}
              slot="partner-a"
              label={t("editor.partnerAPhotoLabel")}
              urlValue={couple.data.partnerAPhotoUrl}
              urlPlaceholder={t("editor.partnerAPhotoUrl")}
              canEdit={canEdit}
              onChange={(url) =>
                updateSection("couple", (s) => ({
                  ...s,
                  data: { ...s.data, partnerAPhotoUrl: url },
                }))
              }
            />
            <InvitationImageUploadField
              weddingId={data.weddingId}
              slot="partner-b"
              label={t("editor.partnerBPhotoLabel")}
              urlValue={couple.data.partnerBPhotoUrl}
              urlPlaceholder={t("editor.partnerBPhotoUrl")}
              canEdit={canEdit}
              onChange={(url) =>
                updateSection("couple", (s) => ({
                  ...s,
                  data: { ...s.data, partnerBPhotoUrl: url },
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
        <fieldset className="flex flex-col gap-3 rounded-lg border border-border bg-background p-4">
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
          <Input
            value={story.data.title}
            disabled={!canEdit}
            maxLength={120}
            placeholder={t("editor.storyTitle")}
            aria-label={t("editor.storyTitle")}
            onChange={(e) =>
              updateSection("story", (s) => ({
                ...s,
                data: { ...s.data, title: e.target.value },
              }))
            }
          />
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

        {/* Schedule */}
        <fieldset className="flex flex-col gap-3 rounded-lg border border-border bg-background p-4">
          <div className="flex items-center justify-between">
            <legend className="text-sm font-semibold">{t("sections.schedule")}</legend>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={schedule.visible}
                disabled={!canEdit}
                onChange={(e) =>
                  updateSection("schedule", (s) => ({ ...s, visible: e.target.checked }))
                }
              />
              {t("editor.visible")}
            </label>
          </div>
          <Input
            value={schedule.data.intro}
            disabled={!canEdit}
            maxLength={400}
            placeholder={t("editor.scheduleIntro")}
            aria-label={t("editor.scheduleIntro")}
            onChange={(e) =>
              updateSection("schedule", (s) => ({
                ...s,
                data: { ...s.data, intro: e.target.value },
              }))
            }
          />
        </fieldset>

        {/* Messages toggle */}
        <label className="flex items-center justify-between rounded-lg border border-border bg-background p-4 text-sm font-medium">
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

        {/* Gallery */}
        <fieldset className="flex flex-col gap-3 rounded-lg border border-border bg-background p-4">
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
          <InvitationGalleryUploadField
            weddingId={data.weddingId}
            urls={gallery.data.imageUrls}
            canEdit={canEdit}
            onChange={(urls) =>
              updateSection("gallery", (s) => ({
                ...s,
                data: { ...s.data, imageUrls: urls },
              }))
            }
          />
        </fieldset>

        {/* Digital Envelope (display-only, D-022) */}
        <fieldset className="flex flex-col gap-3 rounded-lg border border-border bg-background p-4">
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
          <textarea
            value={envelope.data.note}
            disabled={!canEdit}
            maxLength={400}
            placeholder={t("editor.envelopeCustomNote")}
            aria-label={t("editor.envelopeCustomNote")}
            className={textareaClass}
            onChange={(e) =>
              updateSection("envelope", (s) => ({
                ...s,
                data: { ...s.data, note: e.target.value },
              }))
            }
          />
          <div className="flex flex-col gap-3">
            {bankAccounts.map((account, idx) => (
              <div
                key={idx}
                className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    {t("editor.bankAccountLabel", { n: idx + 1 })}
                  </span>
                  {canEdit ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={t("editor.removeBankAccount", { n: idx + 1 })}
                      onClick={() =>
                        updateSection("envelope", (s) => ({
                          ...s,
                          data: {
                            ...s.data,
                            bankAccounts: s.data.bankAccounts.filter((_, i) => i !== idx),
                          },
                        }))
                      }
                    >
                      {t("editor.removeBankAccount", { n: idx + 1 })}
                    </Button>
                  ) : null}
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Input
                    value={account.bankName}
                    disabled={!canEdit}
                    placeholder={t("editor.bankName")}
                    aria-label={t("editor.bankName")}
                    onChange={(e) =>
                      updateSection("envelope", (s) => ({
                        ...s,
                        data: {
                          ...s.data,
                          bankAccounts: s.data.bankAccounts.map((row, i) =>
                            i === idx ? { ...row, bankName: e.target.value } : row,
                          ),
                        },
                      }))
                    }
                  />
                  <Input
                    value={account.accountNumber}
                    disabled={!canEdit}
                    placeholder={t("editor.accountNumber")}
                    aria-label={t("editor.accountNumber")}
                    onChange={(e) =>
                      updateSection("envelope", (s) => ({
                        ...s,
                        data: {
                          ...s.data,
                          bankAccounts: s.data.bankAccounts.map((row, i) =>
                            i === idx ? { ...row, accountNumber: e.target.value } : row,
                          ),
                        },
                      }))
                    }
                  />
                  <Input
                    value={account.accountHolder}
                    disabled={!canEdit}
                    placeholder={t("editor.accountHolder")}
                    aria-label={t("editor.accountHolder")}
                    onChange={(e) =>
                      updateSection("envelope", (s) => ({
                        ...s,
                        data: {
                          ...s.data,
                          bankAccounts: s.data.bankAccounts.map((row, i) =>
                            i === idx ? { ...row, accountHolder: e.target.value } : row,
                          ),
                        },
                      }))
                    }
                  />
                </div>
              </div>
            ))}
            {canEdit && bankAccounts.length < 5 ? (
              <div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    updateSection("envelope", (s) => ({
                      ...s,
                      data: {
                        ...s.data,
                        bankAccounts: [
                          ...s.data.bankAccounts,
                          { bankName: "", accountNumber: "", accountHolder: "" },
                        ],
                      },
                    }))
                  }
                >
                  {t("editor.addBankAccount")}
                </Button>
              </div>
            ) : null}
          </div>
          <InvitationImageUploadField
            weddingId={data.weddingId}
            slot="qris"
            label={t("editor.qrisImageLabel")}
            urlValue={envelope.data.qrisImageUrl}
            urlPlaceholder={t("editor.qrisImageUrl")}
            canEdit={canEdit}
            contain
            onChange={(url) =>
              updateSection("envelope", (s) => ({
                ...s,
                data: { ...s.data, qrisImageUrl: url },
              }))
            }
          />
        </fieldset>

        {/* Opt-in Music (D-014, DG-10) */}
        <fieldset className="flex flex-col gap-3 rounded-lg border border-border bg-background p-4">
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
                data: { ...s.data, trackKey: e.target.value as MusicTrackKey },
              }))
            }
          >
            {MUSIC_TRACK_KEYS.map((track) => (
              <option key={track} value={track}>
                {t(`tracks.${track}`)}
              </option>
            ))}
          </select>
          <InvitationMusicExtras
            weddingId={data.weddingId}
            trackKey={music.data.trackKey}
            customAudioUrl={music.data.customAudioUrl}
            customAudioTitle={music.data.customAudioTitle}
            audioRightsConfirmed={music.data.audioRightsConfirmed}
            availableCatalogTracks={availableCatalogTracks}
            canEdit={canEdit}
            onChange={(patch) =>
              updateSection("music", (s) => ({
                ...s,
                data: { ...s.data, ...patch },
              }))
            }
          />
        </fieldset>
      </section>

      {canEdit ? (
        <div className="sticky bottom-24 z-20 md:bottom-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card/95 px-4 py-3 shadow-card backdrop-blur">
          <div className="flex flex-col gap-0.5 text-xs">
            {state.networkLost ? (
              <NetworkNotice show />
            ) : state.error ? (
              <p role="alert" className="font-semibold text-soon">
                {t(`errors.${state.error}`)}
              </p>
            ) : isDirty ? (
              <p role="status" className="font-semibold text-soon">
                Ada perubahan belum disimpan
              </p>
            ) : state.saved ? (
              <p role="status" className="font-semibold text-brand-text">
                {t("editor.saved")}
              </p>
            ) : (
              <p className="text-muted-foreground">Semua perubahan sudah tersimpan.</p>
            )}
          </div>
          <Button type="submit" disabled={pending}>
            {pending ? "Menyimpan…" : t("editor.saveSubmit")}
          </Button>
        </div>
      ) : (
        <>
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
        </>
      )}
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
    <li className="flex flex-col gap-2 rounded-lg border border-border bg-background p-3">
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
  coupleName,
  canEditGuests,
  isFollowupMode,
}: {
  weddingId: string;
  guest: InvitationSendGuest;
  origin: string;
  slug: string;
  waMessageTemplate: string;
  coupleName: string;
  canEditGuests: boolean;
  isFollowupMode: boolean;
}) {
  const t = useTranslations("invitation");
  const tGuests = useTranslations("guests");
  const [copiedType, setCopiedType] = useState<"link" | "message" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [sentAt, setSentAt] = useState<string | null>(guest.sentAt);
  const [marking, startMark] = useTransition();

  const inviteUrl = `${origin}/u/${slug}?to=${encodeURIComponent(guest.inviteToken)}`;
  const vars = buildGuestMessageVars(guest, coupleName);
  const fullMessage = formatWaMessage(waMessageTemplate, guest.name, inviteUrl, vars);
  const waUrl = buildWaShareUrl(
    guest.phoneNormalized,
    waMessageTemplate,
    guest.name,
    inviteUrl,
    vars,
  );

  function handleUpdateSent(nextSent: boolean) {
    if (!canEditGuests) return;
    setActionError(null);
    startMark(async () => {
      const result = await setGuestSentStatus(weddingId, guest.id, nextSent);
      if (result.ok) {
        setSentAt(result.sentAt ?? (nextSent ? new Date().toISOString() : null));
      } else {
        setActionError(
          result.error === "forbidden" ? t("send.forbiddenToggle") : t("errors.generic"),
        );
      }
    });
  }

  function handleWaClick() {
    window.open(waUrl, "_blank", "noopener,noreferrer");
    if (canEditGuests && !sentAt) {
      handleUpdateSent(true);
    }
  }

  async function handleCopy(kind: "link" | "message", value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedType(kind);
      window.setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // Abaikan bila clipboard ditolak browser.
    }
  }

  const displayStatus =
    sentAt && guest.status === "not_sent"
      ? "sent"
      : !sentAt && guest.status === "sent"
        ? "not_sent"
        : guest.status;

  return (
    <li className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold">{guest.name}</p>
            {guest.groupName ? (
              <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-foreground">
                {guest.groupName}
              </span>
            ) : null}
            {guest.paxQuota ? (
              <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground tabular-nums">
                {guest.paxQuota} orang
              </span>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">
            {guest.phoneNormalized ?? t("send.noPhone")} ·{" "}
            {tGuests(`statuses.${displayStatus}` as "statuses.not_sent")}
            {guest.sessionSummary ? ` · ${guest.sessionSummary}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleCopy("link", inviteUrl)}
          >
            {copiedType === "link" ? t("send.copied") : t("send.copyLink")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleCopy("message", fullMessage)}
          >
            {copiedType === "message" ? t("send.copiedMessage") : t("send.copyMessage")}
          </Button>
          {canEditGuests ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={marking}
              onClick={() => handleUpdateSent(!sentAt)}
            >
              {sentAt ? t("send.markUnsent") : t("send.markSent")}
            </Button>
          ) : null}
          <Button type="button" size="sm" disabled={marking} onClick={handleWaClick}>
            {isFollowupMode ? t("send.openWaFollowup") : t("send.openWa")}
          </Button>
        </div>
      </div>
      {actionError ? (
        <p role="alert" className="text-xs font-semibold text-late">
          {actionError}
        </p>
      ) : null}
    </li>
  );
}

export function SendGuestList({
  weddingId,
  guests,
  groups = [],
  sessions = [],
  origin,
  slug,
  waMessageTemplate,
  coupleName = "",
  canEditGuests = true,
}: {
  weddingId: string;
  guests: InvitationSendGuest[];
  groups?: { id: string; name: string }[];
  sessions?: { id: string; name: string }[];
  origin: string;
  slug: string;
  waMessageTemplate: string;
  coupleName?: string;
  canEditGuests?: boolean;
}) {
  const t = useTranslations("invitation");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<SendFilter>("all");
  const [groupId, setGroupId] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [useFollowupTemplate, setUseFollowupTemplate] = useState(false);

  const summary = summarizeSend(guests);
  const visible = filterSendGuests(guests, { query, filter, groupId, sessionId });
  const isFollowupMode = filter === "followup" || useFollowupTemplate;
  const activeTemplate = resolveSendTemplate(
    isFollowupMode ? "followup" : filter,
    waMessageTemplate,
    DEFAULT_WA_FOLLOWUP_TEMPLATE,
  );

  const sentPercent =
    summary.total > 0 ? Math.min(100, Math.round((summary.sent * 100) / summary.total)) : 0;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 rounded-3xl bg-nav p-6 text-nav-text shadow-card">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span id="send-progress-label" className="text-sm font-medium text-nav-label">
            {t("send.progress", { sent: summary.sent, total: summary.total })}
          </span>
          <span className="text-2xl leading-none font-bold text-lime tabular-nums">
            {sentPercent}%
          </span>
        </div>
        <div
          role="progressbar"
          aria-labelledby="send-progress-label"
          aria-valuenow={sentPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2.5 w-full overflow-hidden rounded-full bg-plum-surface"
        >
          <div className="h-full rounded-full bg-lime" style={{ width: `${sentPercent}%` }} />
        </div>
        <p className="text-xs text-nav-label">
          {t("send.progressDetail", { opened: summary.opened, responded: summary.responded })}
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium text-foreground">{t("send.templateModeLabel")}</p>
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={!isFollowupMode ? "default" : "outline"}
              onClick={() => {
                setUseFollowupTemplate(false);
                if (filter === "followup") setFilter("all");
              }}
            >
              {t("send.modeInvite")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={isFollowupMode ? "default" : "outline"}
              onClick={() => setUseFollowupTemplate(true)}
            >
              {t("send.modeFollowup")}
            </Button>
          </div>
        </div>
        <p className="rounded-2xl bg-muted/60 px-3.5 py-2.5 text-xs whitespace-pre-line text-muted-foreground">
          {activeTemplate}
        </p>
        <p className="text-[11px] text-muted-foreground">{String(t.raw("send.varsHint"))}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-1">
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
            onChange={(event) => {
              const next = event.target.value as SendFilter;
              setFilter(next);
              if (next === "followup") setUseFollowupTemplate(true);
            }}
            className="h-12 w-full rounded-xl border border-input bg-card px-3.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {SEND_FILTERS.map((value) => (
              <option key={value} value={value}>
                {t(`send.filters.${value}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="send-group">{t("send.groupLabel")}</Label>
          <select
            id="send-group"
            value={groupId}
            onChange={(event) => setGroupId(event.target.value)}
            className="h-12 w-full rounded-xl border border-input bg-card px-3.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="">{t("send.allGroups")}</option>
            <option value="none">{t("send.noGroup")}</option>
            {groups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="send-session">{t("send.sessionLabel")}</Label>
          <select
            id="send-session"
            value={sessionId}
            onChange={(event) => setSessionId(event.target.value)}
            className="h-12 w-full rounded-xl border border-input bg-card px-3.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="">{t("send.allSessions")}</option>
            {sessions.map((session) => (
              <option key={session.id} value={session.id}>
                {session.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p role="status" className="text-xs text-muted-foreground">
        {t("send.showing", { shown: visible.length, total: guests.length })}
      </p>

      {visible.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-border bg-card/60 p-8 text-center text-muted-foreground">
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
              waMessageTemplate={activeTemplate}
              coupleName={coupleName}
              canEditGuests={canEditGuests}
              isFollowupMode={isFollowupMode}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
