"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { fieldClass } from "@/components/form-styles";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WEDDING_TIMEZONES, timezoneLabel } from "@/lib/dates";
import type { WeddingDetails } from "./queries";
import {
  deleteWeddingPermanently,
  setWeddingStatus,
  updateWeddingSettings,
  type PermanentDeleteActionState,
  type SettingsActionState,
} from "./settings-actions";
import { submitWithoutReset } from "@/lib/form-submit";

function initialDateMode(wedding: WeddingDetails): "exact" | "range" | "unknown" {
  if (!wedding.dateStart) return "unknown";
  return wedding.dateIsFinal ? "exact" : "range";
}

export function WeddingMetadataForm({ wedding }: { wedding: WeddingDetails }) {
  const t = useTranslations("settings");
  const tCreate = useTranslations("weddings.create");
  const [dateMode, setDateMode] = useState<"exact" | "range" | "unknown">(() =>
    initialDateMode(wedding),
  );
  const [state, action, pending] = useActionState<SettingsActionState, FormData>(
    updateWeddingSettings.bind(null, wedding.id),
    {},
  );
  const disabled = pending || wedding.status === "archived";

  return (
    <form
      onSubmit={submitWithoutReset(action)}
      className="flex flex-col gap-5 rounded-3xl border border-border bg-card p-6 shadow-card"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="settings-display-name">{t("fields.displayName")}</Label>
          <Input
            id="settings-display-name"
            name="displayName"
            required
            maxLength={120}
            defaultValue={wedding.displayName}
            disabled={disabled}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="settings-partner-a">{tCreate("partnerA")}</Label>
          <Input
            id="settings-partner-a"
            name="partnerA"
            required
            maxLength={80}
            defaultValue={wedding.partnerA}
            disabled={disabled}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="settings-partner-b">{tCreate("partnerB")}</Label>
          <Input
            id="settings-partner-b"
            name="partnerB"
            required
            maxLength={80}
            defaultValue={wedding.partnerB}
            disabled={disabled}
          />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="settings-date-mode">{t("fields.dateMode")}</Label>
          <select
            id="settings-date-mode"
            name="dateMode"
            className={`${fieldClass} h-12`}
            value={dateMode}
            onChange={(event) => setDateMode(event.target.value as "exact" | "range" | "unknown")}
            disabled={disabled}
          >
            <option value="exact">{tCreate("dateMode.exact")}</option>
            <option value="range">{tCreate("dateMode.range")}</option>
            <option value="unknown">{tCreate("dateMode.unknown")}</option>
          </select>
        </div>
        {dateMode !== "unknown" ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="settings-date-start">
              {dateMode === "range" ? tCreate("dateRangeStart") : tCreate("dateStart")}
            </Label>
            <Input
              id="settings-date-start"
              name="dateStart"
              type="date"
              required
              defaultValue={wedding.dateStart ?? ""}
              disabled={disabled}
            />
          </div>
        ) : (
          <input type="hidden" name="dateStart" value="" />
        )}
        {dateMode === "range" ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="settings-date-end">{tCreate("dateRangeEnd")}</Label>
            <Input
              id="settings-date-end"
              name="dateEnd"
              type="date"
              required
              defaultValue={wedding.dateEnd ?? ""}
              disabled={disabled}
            />
          </div>
        ) : (
          <input type="hidden" name="dateEnd" value="" />
        )}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="settings-city">{tCreate("city")}</Label>
          <Input
            id="settings-city"
            name="city"
            maxLength={80}
            defaultValue={wedding.city}
            disabled={disabled}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="settings-timezone">{tCreate("timezone")}</Label>
          <select
            id="settings-timezone"
            name="timezone"
            className={`${fieldClass} h-12`}
            defaultValue={wedding.timezone}
            disabled={disabled}
          >
            {WEDDING_TIMEZONES.map((zone) => (
              <option key={zone} value={zone}>
                {timezoneLabel(zone)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="settings-guests">{tCreate("guestEstimate")}</Label>
          <Input
            id="settings-guests"
            name="guestEstimate"
            inputMode="numeric"
            pattern="[0-9]*"
            defaultValue={wedding.guestEstimate ? String(wedding.guestEstimate) : ""}
            disabled={disabled}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="settings-budget">{tCreate("totalBudget")}</Label>
          <Input
            id="settings-budget"
            name="totalBudget"
            inputMode="numeric"
            defaultValue={wedding.totalBudget ? String(wedding.totalBudget) : ""}
            disabled={disabled}
          />
        </div>
      </div>

      {state.error ? (
        <p role="alert" className="font-semibold text-soon">
          {t(`errors.${state.error}`)}
        </p>
      ) : null}
      {state.saved ? (
        <p role="status" className="text-sm text-brand-text">
          {t("saved")}
        </p>
      ) : null}
      {state.saved && state.dateChanged ? (
        <div role="status" className="rounded-2xl border border-border bg-muted/50 p-4 text-sm">
          <p className="font-semibold">{t("dateChanged.title")}</p>
          <p className="mt-1 text-muted-foreground">{t("dateChanged.body")}</p>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            <Link href={`/app/w/${wedding.id}/acara`} className="font-medium underline">
              {t("dateChanged.sessions")}
            </Link>
            <Link href={`/app/w/${wedding.id}/checklist`} className="font-medium underline">
              {t("dateChanged.checklist")}
            </Link>
          </p>
        </div>
      ) : null}

      <Button type="submit" className="sm:self-start" disabled={disabled}>
        {t("save")}
      </Button>
    </form>
  );
}

export function WeddingArchiveControl({
  weddingId,
  status,
}: {
  weddingId: string;
  status: "active" | "archived";
}) {
  const t = useTranslations("settings.archive");
  const nextStatus = status === "active" ? "archived" : "active";
  const [state, action, pending] = useActionState<SettingsActionState>(
    setWeddingStatus.bind(null, weddingId, nextStatus),
    {},
  );

  return (
    <div className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-6 shadow-card">
      <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
        {status === "active" ? t("title") : t("archivedTitle")}
      </h2>
      <p className="text-sm text-muted-foreground">
        {status === "active" ? t("body") : t("archivedBody")}
      </p>
      <form
        action={action}
        onSubmit={(event) => {
          const prompt = status === "active" ? t("confirmArchive") : t("confirmUnarchive");
          if (!window.confirm(prompt)) event.preventDefault();
        }}
      >
        <Button type="submit" variant="outline" disabled={pending}>
          {status === "active" ? t("archiveButton") : t("unarchiveButton")}
        </Button>
      </form>
      {state.error ? (
        <p role="alert" className="font-semibold text-soon">
          {t("error")}
        </p>
      ) : null}
    </div>
  );
}

export function WeddingDataExportControl({ weddingId }: { weddingId: string }) {
  const t = useTranslations("settings.export");

  return (
    <div className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-6 shadow-card">
      <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
        {t("title")}
      </h2>
      <p className="text-sm text-muted-foreground">{t("body")}</p>
      <div className="flex flex-wrap gap-3">
        <a
          href={`/app/w/${weddingId}/pengaturan/ekspor?format=json`}
          download
          className={buttonVariants({ variant: "outline" })}
        >
          {t("downloadJson")}
        </a>
        <a
          href={`/app/w/${weddingId}/pengaturan/ekspor?format=csv`}
          download
          className={buttonVariants({ variant: "outline" })}
        >
          {t("downloadCsv")}
        </a>
      </div>
    </div>
  );
}

export function WeddingPermanentDeleteControl({
  weddingId,
  displayName,
}: {
  weddingId: string;
  displayName: string;
}) {
  const t = useTranslations("settings.deletePermanent");
  const [confirmText, setConfirmText] = useState("");
  const [state, action, pending] = useActionState<PermanentDeleteActionState, FormData>(
    deleteWeddingPermanently.bind(null, weddingId),
    {},
  );
  const matches = confirmText.trim() === displayName.trim();

  return (
    <div className="flex flex-col gap-3 rounded-3xl border border-late/40 bg-card p-6 shadow-card">
      <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em] text-late">
        {t("title")}
      </h2>
      <p className="text-sm text-muted-foreground">{t("body")}</p>
      <form
        action={action}
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          if (!window.confirm(t("confirmDialog"))) event.preventDefault();
        }}
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="settings-delete-confirm">
            {t("confirmLabel", { name: displayName })}
          </Label>
          <Input
            id="settings-delete-confirm"
            name="confirmName"
            required
            autoComplete="off"
            placeholder={displayName}
            value={confirmText}
            onChange={(event) => setConfirmText(event.target.value)}
            disabled={pending}
          />
        </div>
        {state.error ? (
          <p role="alert" className="font-semibold text-late">
            {state.error === "confirmMismatch" ? t("mismatch") : t("error")}
          </p>
        ) : null}
        <Button
          type="submit"
          variant="outline"
          className="border-late text-late hover:bg-late/10 sm:self-start"
          disabled={pending || !matches}
        >
          {t("button")}
        </Button>
      </form>
    </div>
  );
}
