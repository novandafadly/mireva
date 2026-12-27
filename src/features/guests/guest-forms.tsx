"use client";

import { FormError } from "@/components/form-error";
import { invalidFieldProps } from "@/lib/form-a11y";
import { startTransition, useActionState, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { fieldClass, summaryClass } from "@/components/form-styles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NetworkNotice } from "@/components/network-notice";
import { submitWithoutReset } from "@/lib/form-submit";
import { guardNetwork, type NetworkAware } from "@/lib/network-guard";
import { useResetOnSuccess } from "@/lib/use-reset-on-success";
import {
  createGuest,
  createGuestGroup,
  deleteGuest,
  getGuestDeleteImpact,
  deleteGuestGroup,
  renameGuestGroup,
  rotateGuestTokens,
  setSessionsForGuests,
  updateGuest,
  type GuestActionState,
} from "./actions";
import type { EventSessionDetail, GuestGroup, GuestRow } from "./queries";
import { GUEST_CATEGORIES, GUEST_SIDES } from "./schema";
import { initialSessionSelection } from "./session-choice";

const selectClass = `${fieldClass} h-12`;

const guestStatusTone: Record<string, string> = {
  checked_in: "bg-ok-wash text-ok",
  rsvp_attending: "bg-ok-wash text-ok",
  rsvp_declined: "bg-late-wash text-late",
  opened: "bg-soon-wash text-soon",
  sent: "bg-soon-wash text-soon",
  not_sent: "bg-muted text-muted-foreground",
};

function GuestFields({
  groups,
  sessions,
  guest,
  idPrefix,
}: {
  groups: GuestGroup[];
  sessions: EventSessionDetail[];
  guest?: GuestRow;
  idPrefix: string;
}) {
  const t = useTranslations("guests");
  const selectedSessions = new Set(
    guest ? guest.sessionIds : initialSessionSelection(sessions.map((session) => session.id)),
  );

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-name`}>{t("form.name")}</Label>
        <Input
          id={`${idPrefix}-name`}
          name="name"
          required
          maxLength={120}
          defaultValue={guest?.name ?? ""}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-phone`}>{t("form.phone")}</Label>
        <Input
          id={`${idPrefix}-phone`}
          name="phone"
          type="tel"
          maxLength={40}
          defaultValue={guest?.phone ?? ""}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-side`}>{t("form.side")}</Label>
        <select
          id={`${idPrefix}-side`}
          name="side"
          defaultValue={guest?.side ?? "both"}
          className={selectClass}
        >
          {GUEST_SIDES.map((side) => (
            <option key={side} value={side}>
              {t(`sides.${side}`)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-category`}>{t("form.category")}</Label>
        <select
          id={`${idPrefix}-category`}
          name="category"
          defaultValue={guest?.category ?? "regular"}
          className={selectClass}
        >
          {GUEST_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {t(`categories.${category}`)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-group`}>{t("form.group")}</Label>
        <select
          id={`${idPrefix}-group`}
          name="groupId"
          defaultValue={guest?.groupId ?? ""}
          className={selectClass}
        >
          <option value="">{t("form.noGroup")}</option>
          {groups.map((group) => (
            <option key={group.id} value={group.id}>
              {group.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-pax`}>{t("form.paxQuota")}</Label>
        <Input
          id={`${idPrefix}-pax`}
          name="paxQuota"
          type="number"
          min={1}
          max={50}
          required
          defaultValue={String(guest?.paxQuota ?? 1)}
        />
      </div>
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-notes`}>{t("form.notes")}</Label>
        <Input
          id={`${idPrefix}-notes`}
          name="notes"
          maxLength={500}
          defaultValue={guest?.notes ?? ""}
        />
      </div>
      <fieldset className="flex flex-col gap-2 sm:col-span-2">
        <legend className="text-sm font-medium">{t("form.sessions")}</legend>
        {guest
          ? sessions.map((session) => (
              <input key={session.id} type="hidden" name="loadedSessionIds" value={session.id} />
            ))
          : null}
        {!guest && sessions.length > 1 ? (
          <p className="text-xs text-muted-foreground">{t("form.sessionsRequiredHint")}</p>
        ) : null}
        {sessions.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t("form.noSessions")}</p>
        ) : (
          <div className="flex flex-wrap gap-4">
            {sessions.map((session) => (
              <label key={session.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="sessionIds"
                  value={session.id}
                  defaultChecked={selectedSessions.has(session.id)}
                  className="size-4 accent-primary"
                />
                <span>{session.name}</span>
              </label>
            ))}
          </div>
        )}
      </fieldset>
    </div>
  );
}

export function AddGuestForm({
  weddingId,
  groups,
  sessions,
}: {
  weddingId: string;
  groups: GuestGroup[];
  sessions: EventSessionDetail[];
}) {
  const t = useTranslations("guests");
  const [state, action, pending] = useActionState<NetworkAware<GuestActionState>, FormData>(
    guardNetwork(createGuest.bind(null, weddingId)),
    {},
  );
  const formRef = useResetOnSuccess(state);

  return (
    <details className="rounded-3xl border border-border bg-card p-5 shadow-card">
      <summary className={summaryClass}>{t("form.addTitle")}</summary>
      <form
        {...invalidFieldProps}
        ref={formRef}
        onSubmit={submitWithoutReset(action)}
        className="mt-4 flex flex-col gap-4 border-t border-line-2 pt-4"
      >
        <GuestFields groups={groups} sessions={sessions} idPrefix="new-guest" />
        <NetworkNotice show={state.networkLost} />
        {state.error ? (
          <FormError className="text-sm font-semibold text-soon">
            {t(`errors.${state.error}`)}
          </FormError>
        ) : null}
        {state.saved ? (
          <p role="status" className="text-sm font-medium text-brand-text">
            {t("form.saved")}
          </p>
        ) : null}
        <div>
          <Button type="submit" disabled={pending}>
            {t("form.addSubmit")}
          </Button>
        </div>
      </form>
    </details>
  );
}

export function GuestRowCard({
  weddingId,
  guest,
  groupName,
  groups,
  sessions,
  canEdit,
}: {
  weddingId: string;
  guest: GuestRow;
  groupName: string | null;
  groups: GuestGroup[];
  sessions: EventSessionDetail[];
  canEdit: boolean;
}) {
  const t = useTranslations("guests");
  const [editing, setEditing] = useState(false);
  const [updateState, updateAction, updating] = useActionState<GuestActionState, FormData>(
    updateGuest.bind(null, weddingId, guest.id),
    {},
  );
  const [deleteState, deleteAction, deleting] = useActionState<GuestActionState>(
    deleteGuest.bind(null, weddingId, guest.id),
    {},
  );
  const [checkingImpact, startImpactCheck] = useTransition();
  const [impactError, setImpactError] = useState(false);
  const [rotateState, rotateAction, rotating] = useActionState<GuestActionState>(
    rotateGuestTokens.bind(null, weddingId, guest.id),
    {},
  );

  const sessionMap = new Map(sessions.map((s) => [s.id, s.name]));
  const sessionNames = guest.sessionIds
    .map((id) => sessionMap.get(id))
    .filter((name): name is string => Boolean(name));

  return (
    <li className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{guest.name}</h3>
            <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-foreground">
              {t(`categories.${guest.category}`)}
            </span>
            <span className="rounded-full border border-border bg-background px-2.5 py-0.5 text-xs text-muted-foreground">
              {t(`sides.${guest.side}`)}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                guestStatusTone[guest.status] ?? "bg-muted text-muted-foreground"
              }`}
            >
              {t(`statuses.${guest.status}` as `statuses.${"not_sent"}`)}
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            {t("paxCount", { pax: guest.paxQuota })}
            {guest.phoneNormalized ? ` · ${guest.phoneNormalized}` : ""}
            {groupName ? ` · ${groupName}` : ""}
            {sessionNames.length > 0 ? ` · ${sessionNames.join(", ")}` : ""}
          </p>
          {guest.notes ? <p className="text-xs text-muted-foreground">{guest.notes}</p> : null}
        </div>

        {canEdit ? (
          <div className="flex flex-wrap items-center gap-1">
            <Button type="button" variant="ghost" size="sm" onClick={() => setEditing((v) => !v)}>
              {t("form.edit")}
            </Button>
            <form
              {...invalidFieldProps}
              action={rotateAction}
              onSubmit={(event) => {
                if (!window.confirm(t("form.rotateConfirm", { name: guest.name }))) {
                  event.preventDefault();
                }
              }}
            >
              <Button type="submit" variant="ghost" size="sm" disabled={rotating}>
                {t("form.rotateToken")}
              </Button>
            </form>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={deleting || checkingImpact}
              onClick={() => {
                setImpactError(false);
                startImpactCheck(async () => {
                  const res = await getGuestDeleteImpact(weddingId, guest.id);
                  if (!res.impact) {
                    setImpactError(true);
                    return;
                  }
                  const message =
                    res.impact.checkins === null
                      ? t("form.deleteConfirmImpactNoCheckins", {
                          name: guest.name,
                          rsvps: res.impact.rsvps,
                        })
                      : t("form.deleteConfirmImpact", {
                          name: guest.name,
                          rsvps: res.impact.rsvps,
                          checkins: res.impact.checkins,
                        });
                  if (window.confirm(message)) startTransition(() => deleteAction());
                });
              }}
            >
              {t("form.delete")}
            </Button>
          </div>
        ) : null}
      </div>

      {impactError ? (
        <FormError className="text-sm font-semibold text-soon">{t("form.impactFailed")}</FormError>
      ) : null}
      {(deleteState.error ?? rotateState.error) ? (
        <FormError className="text-sm font-semibold text-soon">
          {t(`errors.${(deleteState.error ?? rotateState.error)!}`)}
        </FormError>
      ) : null}
      {rotateState.saved ? (
        <p role="status" className="text-xs font-medium text-brand-text">
          {t("form.saved")}
        </p>
      ) : null}

      {editing && canEdit ? (
        <form
          {...invalidFieldProps}
          action={updateAction}
          className="mt-2 flex flex-col gap-3 border-t border-line-2 pt-3"
        >
          <GuestFields
            groups={groups}
            sessions={sessions}
            guest={guest}
            idPrefix={`edit-guest-${guest.id}`}
          />
          {updateState.error ? (
            <FormError className="text-sm font-semibold text-soon">
              {t(`errors.${updateState.error}`)}
            </FormError>
          ) : null}
          {updateState.saved ? (
            <p role="status" className="text-sm font-medium text-brand-text">
              {t("form.saved")}
            </p>
          ) : null}
          <div>
            <Button type="submit" disabled={updating}>
              {t("form.saveSubmit")}
            </Button>
          </div>
        </form>
      ) : null}
    </li>
  );
}

export function AddGuestGroupForm({ weddingId }: { weddingId: string }) {
  const t = useTranslations("guests");
  const [state, action, pending] = useActionState<GuestActionState, FormData>(
    createGuestGroup.bind(null, weddingId),
    {},
  );
  return (
    <form
      {...invalidFieldProps}
      action={action}
      className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5 shadow-card sm:flex-row sm:items-end"
    >
      <div className="flex flex-1 flex-col gap-1.5">
        <Label htmlFor="new-group-name">{t("groups.name")}</Label>
        <Input id="new-group-name" name="name" required maxLength={80} />
      </div>
      <Button type="submit" disabled={pending}>
        {t("groups.addSubmit")}
      </Button>
      {state.error ? (
        <FormError className="text-sm font-semibold text-soon">
          {t(`errors.${state.error}`)}
        </FormError>
      ) : null}
    </form>
  );
}

export function GuestGroupRow({
  weddingId,
  group,
  guestCount = 0,
  canEdit,
}: {
  weddingId: string;
  group: GuestGroup;
  guestCount?: number;
  canEdit: boolean;
}) {
  const t = useTranslations("guests");
  const [renameState, renameAction, renaming] = useActionState<GuestActionState, FormData>(
    renameGuestGroup.bind(null, weddingId, group.id),
    {},
  );
  const [deleteState, deleteAction, deleting] = useActionState<GuestActionState>(
    deleteGuestGroup.bind(null, weddingId, group.id),
    {},
  );

  if (!canEdit) {
    return (
      <li className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border border-border bg-card px-5 py-4 font-medium shadow-card">
        <span>{group.name}</span>
        <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground tabular-nums">
          {guestCount} tamu
        </span>
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-2 rounded-3xl border border-border bg-card p-5 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <form
          {...invalidFieldProps}
          action={renameAction}
          className="flex flex-1 flex-wrap items-center gap-2"
        >
          <Input
            name="name"
            defaultValue={group.name}
            required
            maxLength={80}
            aria-label={t("groups.name")}
            className="min-w-44 flex-1"
          />
          <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground tabular-nums">
            {guestCount} tamu
          </span>
          <Button type="submit" variant="secondary" disabled={renaming}>
            {t("groups.rename")}
          </Button>
        </form>
        <form
          {...invalidFieldProps}
          action={deleteAction}
          onSubmit={(event) => {
            if (!window.confirm(t("groups.deleteConfirm", { name: group.name }))) {
              event.preventDefault();
            }
          }}
        >
          <Button type="submit" variant="ghost" disabled={deleting}>
            {t("groups.delete")}
          </Button>
        </form>
      </div>
      {(renameState.error ?? deleteState.error) ? (
        <FormError className="text-sm font-semibold text-soon">
          {t(`errors.${(renameState.error ?? deleteState.error)!}`)}
        </FormError>
      ) : null}
    </li>
  );
}

/**
 * Atur sesi untuk semua tamu hasil saringan. Hanya jadwal yang berubah: tautan undangan tiap
 * tamu tetap sama.
 */
export function BulkSessionsForm({
  weddingId,
  guestIds,
  sessions,
}: {
  weddingId: string;
  guestIds: string[];
  sessions: EventSessionDetail[];
}) {
  const t = useTranslations("guests");
  const [chosen, setChosen] = useState<Set<string>>(() => new Set());
  const [state, setState] = useState<GuestActionState | null>(null);
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);

  function apply() {
    setState(null);
    startTransition(async () => {
      const result = await setSessionsForGuests(weddingId, {
        guestIds,
        sessionIds: [...chosen],
      });
      setState(result);
      setConfirming(false);
    });
  }

  return (
    <details className="rounded-3xl border border-border bg-card p-5 shadow-card">
      <summary className="cursor-pointer text-sm font-semibold">{t("bulkSessions.title")}</summary>
      <div className="mt-3 flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">
          {t("bulkSessions.lead", { count: guestIds.length })}
        </p>
        <fieldset className="flex flex-wrap gap-4">
          <legend className="sr-only">{t("form.sessions")}</legend>
          {sessions.map((session) => (
            <label key={session.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={chosen.has(session.id)}
                onChange={(event) => {
                  const next = new Set(chosen);
                  if (event.target.checked) next.add(session.id);
                  else next.delete(session.id);
                  setChosen(next);
                  setConfirming(false);
                }}
                className="size-4 accent-primary"
              />
              <span>{session.name}</span>
            </label>
          ))}
        </fieldset>
        {confirming ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm font-semibold">
              {t("bulkSessions.confirm", { count: guestIds.length })}
            </p>
            <Button type="button" disabled={pending} onClick={apply}>
              {pending ? t("bulkSessions.applying") : t("bulkSessions.apply")}
            </Button>
            <Button type="button" variant="outline" onClick={() => setConfirming(false)}>
              {t("bulkSessions.cancel")}
            </Button>
          </div>
        ) : (
          <div>
            <Button
              type="button"
              variant="secondary"
              disabled={chosen.size === 0 || guestIds.length === 0}
              onClick={() => setConfirming(true)}
            >
              {t("bulkSessions.review")}
            </Button>
          </div>
        )}
        {state?.error ? (
          <FormError className="text-sm font-semibold text-soon">
            {t(`errors.${state.error}`)}
          </FormError>
        ) : null}
        {state?.saved ? (
          <p role="status" className="text-sm font-semibold text-brand-text">
            {t("bulkSessions.saved")}
          </p>
        ) : null}
      </div>
    </details>
  );
}
