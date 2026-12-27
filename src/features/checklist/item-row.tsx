"use client";

import { useActionState, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Circle, CircleCheck, CircleDot, CircleMinus } from "lucide-react";
import { HTag } from "@/components/h-tag";
import { LateLabel } from "@/components/status-label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { summaryClass } from "@/components/form-styles";
import { AttachmentList } from "@/features/attachments/attachment-list";
import type { Attachment } from "@/features/attachments/schema";
import {
  deleteChecklistItem,
  dismissChecklistDraft,
  setChecklistStatus,
  toggleChecklistDone,
  updateChecklistItem,
  type ChecklistActionState,
} from "./actions";
import { taskAnchorId } from "./links";
import { fieldClass, ItemFields, type AssigneeOption } from "./item-fields";
import { STATUSES, type ChecklistItem } from "./schema";
import { submitWithoutReset } from "@/lib/form-submit";

export function ItemRow({
  weddingId,
  item,
  assignees,
  assigneeName,
  dueLabel,
  hDays,
  overdue,
  canEdit,
  canSetStatus,
  isMine,
  attachments,
}: {
  weddingId: string;
  item: ChecklistItem;
  assignees: AssigneeOption[];
  assigneeName: string | null;
  dueLabel: string | null;
  hDays: number | null;
  overdue: boolean;
  canEdit: boolean;
  canSetStatus: boolean;
  isMine: boolean;
  attachments: Attachment[];
}) {
  const t = useTranslations("checklist");
  const [statusState, statusAction, savingStatus] = useActionState<ChecklistActionState, FormData>(
    setChecklistStatus.bind(null, weddingId, item.id),
    {},
  );
  const [editState, editAction, saving] = useActionState<ChecklistActionState, FormData>(
    updateChecklistItem.bind(null, weddingId, item.id),
    {},
  );
  const [deleteState, deleteAction, deleting] = useActionState<ChecklistActionState>(
    deleteChecklistItem.bind(null, weddingId, item.id),
    {},
  );
  const [quickError, setQuickError] = useState<ChecklistActionState["error"]>();
  const [toggling, startToggle] = useTransition();
  const error = quickError ?? statusState.error ?? editState.error ?? deleteState.error;
  const finished = item.status === "done" || item.status === "skipped";

  const StatusIcon = {
    todo: Circle,
    in_progress: CircleDot,
    done: CircleCheck,
    skipped: CircleMinus,
  }[item.status];
  const late = overdue && !finished;

  function handleQuickToggle() {
    setQuickError(undefined);
    startToggle(async () => {
      const res = await toggleChecklistDone(weddingId, item.id, item.status !== "done");
      if (res.error) setQuickError(res.error);
    });
  }

  function handleDismissDraft() {
    setQuickError(undefined);
    startToggle(async () => {
      const res = await dismissChecklistDraft(weddingId, item.id);
      if (res.error) setQuickError(res.error);
    });
  }

  return (
    <li
      id={taskAnchorId(item.id)}
      className="flex scroll-mt-24 flex-col gap-3 border-t border-line-2 px-4 py-3 md:px-6"
    >
      <div className="flex items-start gap-3">
        {canSetStatus ? (
          <button
            type="button"
            disabled={toggling}
            aria-label={
              item.status === "done"
                ? `Tandai "${item.title}" belum selesai`
                : `Tandai "${item.title}" selesai`
            }
            aria-pressed={item.status === "done"}
            onClick={handleQuickToggle}
            className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <StatusIcon
              aria-hidden="true"
              className={`size-6 ${item.status === "done" ? "text-ok" : "text-muted-foreground"}`}
              strokeWidth={1.5}
            />
          </button>
        ) : (
          <StatusIcon
            aria-hidden="true"
            className={`mt-0.5 size-6 shrink-0 ${item.status === "done" ? "text-ok" : "text-muted-foreground"}`}
            strokeWidth={1.5}
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p
            className={
              finished ? "font-semibold text-muted-foreground line-through" : "font-semibold"
            }
          >
            {item.title}
          </p>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
            <span className="sr-only">{t(`statuses.${item.status}`)}</span>
            {!canSetStatus && item.status !== "todo" ? (
              <span aria-hidden="true">{t(`statuses.${item.status}`)}</span>
            ) : null}
            {dueLabel ? (
              <span className="inline-flex items-center gap-2">
                {late ? <LateLabel>{t("overdue")}</LateLabel> : null}
                {t("due", { date: dueLabel })}
                {hDays !== null ? <HTag days={hDays} title={t("hTag", { days: hDays })} /> : null}
              </span>
            ) : null}
            {assigneeName ? <span>{t("assignee", { name: assigneeName })}</span> : null}
            {isMine ? <span className="font-semibold text-foreground">{t("mine")}</span> : null}
            {item.needsReview ? (
              <span className="inline-flex items-center gap-2">
                <span className="rounded-full bg-soon-wash px-2.5 py-0.5 text-xs font-semibold text-soon">
                  {t("draft")}
                </span>
                {canEdit ? (
                  <button
                    type="button"
                    disabled={toggling}
                    onClick={handleDismissDraft}
                    className="text-xs font-medium text-brand-text underline underline-offset-2 disabled:opacity-50"
                  >
                    Tandai ditinjau
                  </button>
                ) : null}
              </span>
            ) : null}
          </p>
          {item.description ? <p>{item.description}</p> : null}
          {item.notes && !canSetStatus ? (
            <p className="text-muted-foreground">{item.notes}</p>
          ) : null}
        </div>
      </div>

      <AttachmentList
        weddingId={weddingId}
        entityType="checklist_item"
        entityId={item.id}
        entityTitle={item.title}
        attachments={attachments}
        canEdit={canEdit}
      />

      {canSetStatus ? (
        <form
          onSubmit={submitWithoutReset(statusAction)}
          className="flex flex-col gap-3 sm:flex-row sm:items-end sm:pl-9"
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`status-${item.id}`} className="font-semibold">
              {t("status")}
            </label>
            <select
              id={`status-${item.id}`}
              name="status"
              defaultValue={item.status}
              className={`${fieldClass} h-12`}
            >
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {t(`statuses.${status}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-1 flex-col gap-1.5">
            <label htmlFor={`notes-${item.id}`} className="font-semibold">
              {t("fields.notes")}
            </label>
            <Input
              id={`notes-${item.id}`}
              name="notes"
              defaultValue={item.notes}
              maxLength={2000}
            />
          </div>
          <Button type="submit" variant="outline" disabled={savingStatus}>
            {t("saveStatus")}
          </Button>
        </form>
      ) : null}

      {canEdit ? (
        <details className="sm:pl-9">
          <summary className={summaryClass}>{t("edit")}</summary>
          <div className="flex flex-col gap-4 pt-2">
            <form onSubmit={submitWithoutReset(editAction)} className="flex flex-col gap-4">
              <ItemFields idPrefix={`edit-${item.id}`} item={item} assignees={assignees} />
              <Button type="submit" className="sm:self-start" disabled={saving}>
                {t("save")}
              </Button>
            </form>
            <form
              action={deleteAction}
              onSubmit={(event) => {
                if (!window.confirm(t("deleteConfirm", { title: item.title }))) {
                  event.preventDefault();
                }
              }}
            >
              <Button type="submit" variant="destructive" disabled={deleting}>
                {t("delete")}
              </Button>
            </form>
          </div>
        </details>
      ) : null}

      {error ? (
        <p role="alert" className="font-semibold text-soon sm:pl-9">
          {t(`errors.${error}`)}
        </p>
      ) : null}
    </li>
  );
}
