"use client";

import { FormError } from "@/components/form-error";
import { invalidFieldProps } from "@/lib/form-a11y";
import { startTransition, useActionState, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { fieldClass, summaryClass } from "@/components/form-styles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { instantToLocalInput, type WeddingTimezone } from "@/lib/dates";
import {
  createEventSession,
  deleteEventSession,
  getSessionDeleteImpact,
  updateEventSession,
  type GuestActionState,
} from "./actions";
import type { EventSessionDetail } from "./queries";
import { EVENT_SESSION_KINDS } from "./schema";

const selectClass = `${fieldClass} h-12`;

function SessionFields({
  session,
  timezone,
  idPrefix,
}: {
  session?: EventSessionDetail;
  timezone: WeddingTimezone;
  idPrefix: string;
}) {
  const t = useTranslations("sessions");
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-kind`}>{t("fields.kind")}</Label>
        <select
          id={`${idPrefix}-kind`}
          name="kind"
          defaultValue={session?.kind ?? "resepsi"}
          className={selectClass}
        >
          {EVENT_SESSION_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {t(`kinds.${kind}`)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-name`}>{t("fields.name")}</Label>
        <Input
          id={`${idPrefix}-name`}
          name="name"
          required
          maxLength={120}
          defaultValue={session?.name ?? ""}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-start`}>{t("fields.startsAt")}</Label>
        <Input
          id={`${idPrefix}-start`}
          name="startsAt"
          type="datetime-local"
          defaultValue={session?.startsAt ? instantToLocalInput(session.startsAt, timezone) : ""}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-end`}>{t("fields.endsAt")}</Label>
        <Input
          id={`${idPrefix}-end`}
          name="endsAt"
          type="datetime-local"
          defaultValue={session?.endsAt ? instantToLocalInput(session.endsAt, timezone) : ""}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-venue`}>{t("fields.venueName")}</Label>
        <Input
          id={`${idPrefix}-venue`}
          name="venueName"
          maxLength={160}
          defaultValue={session?.venueName ?? ""}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-maps`}>{t("fields.mapsUrl")}</Label>
        <Input
          id={`${idPrefix}-maps`}
          name="mapsUrl"
          type="url"
          maxLength={500}
          defaultValue={session?.mapsUrl ?? ""}
        />
      </div>
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-addr`}>{t("fields.venueAddress")}</Label>
        <Input
          id={`${idPrefix}-addr`}
          name="venueAddress"
          maxLength={400}
          defaultValue={session?.venueAddress ?? ""}
        />
      </div>
    </div>
  );
}

export function AddEventSessionForm({
  weddingId,
  timezone,
}: {
  weddingId: string;
  timezone: WeddingTimezone;
}) {
  const t = useTranslations("sessions");
  const [state, action, pending] = useActionState<GuestActionState, FormData>(
    createEventSession.bind(null, weddingId),
    {},
  );
  return (
    <details className="rounded-3xl border border-border bg-card p-5 shadow-card">
      <summary className={summaryClass}>{t("addTitle")}</summary>
      <form
        {...invalidFieldProps}
        action={action}
        className="mt-4 flex flex-col gap-4 border-t border-line-2 pt-4"
      >
        <SessionFields timezone={timezone} idPrefix="new-session" />
        {state.error ? (
          <FormError className="text-sm font-semibold text-soon">
            {t(`errors.${state.error}`)}
          </FormError>
        ) : null}
        <div>
          <Button type="submit" disabled={pending}>
            {t("addTitle")}
          </Button>
        </div>
      </form>
    </details>
  );
}

export function EventSessionCard({
  weddingId,
  session,
  timezone,
  canEdit,
  scheduleLabel,
}: {
  weddingId: string;
  session: EventSessionDetail;
  timezone: WeddingTimezone;
  canEdit: boolean;
  scheduleLabel: string;
}) {
  const t = useTranslations("sessions");
  const [editing, setEditing] = useState(false);
  const [updateState, updateAction, updating] = useActionState<GuestActionState, FormData>(
    updateEventSession.bind(null, weddingId, session.id),
    {},
  );
  const [deleteState, deleteAction, deleting] = useActionState<GuestActionState>(
    deleteEventSession.bind(null, weddingId, session.id),
    {},
  );
  const [checkingImpact, startImpactCheck] = useTransition();
  const [impactError, setImpactError] = useState(false);

  return (
    <li className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-6 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-heading text-2xl leading-none font-normal tracking-[-0.015em]">
              {session.name}
            </h2>
            <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground">
              {t(`kinds.${session.kind}`)}
            </span>
          </div>
          {scheduleLabel ? <p className="text-sm text-muted-foreground">{scheduleLabel}</p> : null}
          {session.venueName ? <p className="text-sm font-medium">{session.venueName}</p> : null}
          {session.venueAddress ? (
            <p className="text-sm text-muted-foreground">{session.venueAddress}</p>
          ) : null}
          {session.mapsUrl ? (
            <a
              href={session.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-brand-text underline underline-offset-4"
            >
              Google Maps
            </a>
          ) : null}
        </div>

        {canEdit ? (
          <div className="flex items-center gap-1">
            <Button type="button" variant="ghost" size="sm" onClick={() => setEditing((v) => !v)}>
              {t("edit")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={deleting || checkingImpact}
              onClick={() => {
                setImpactError(false);
                startImpactCheck(async () => {
                  const res = await getSessionDeleteImpact(weddingId, session.id);
                  if (!res.impact) {
                    setImpactError(true);
                    return;
                  }
                  const message =
                    res.impact.checkins === null
                      ? t("deleteConfirmImpactNoCheckins", {
                          name: session.name,
                          rsvps: res.impact.rsvps,
                          invited: res.impact.invited ?? 0,
                        })
                      : t("deleteConfirmImpact", {
                          name: session.name,
                          rsvps: res.impact.rsvps,
                          checkins: res.impact.checkins,
                          invited: res.impact.invited ?? 0,
                        });
                  if (window.confirm(message)) startTransition(() => deleteAction());
                });
              }}
            >
              {t("delete")}
            </Button>
          </div>
        ) : null}
      </div>

      {impactError ? (
        <FormError className="text-sm font-semibold text-soon">{t("impactFailed")}</FormError>
      ) : null}
      {deleteState.error ? (
        <FormError className="text-sm font-semibold text-soon">
          {t(`errors.${deleteState.error}`)}
        </FormError>
      ) : null}

      {editing && canEdit ? (
        <form
          {...invalidFieldProps}
          action={updateAction}
          className="mt-2 flex flex-col gap-3 border-t border-line-2 pt-4"
        >
          <SessionFields
            session={session}
            timezone={timezone}
            idPrefix={`edit-session-${session.id}`}
          />
          {updateState.error ? (
            <FormError className="text-sm font-semibold text-soon">
              {t(`errors.${updateState.error}`)}
            </FormError>
          ) : null}
          <div>
            <Button type="submit" disabled={updating}>
              {t("save")}
            </Button>
          </div>
        </form>
      ) : null}
    </li>
  );
}
