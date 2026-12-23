"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { deleteRundownItem, updateRundownItem, type RundownActionState } from "./actions";
import { RundownFields, type RundownMemberOption } from "./item-fields";
import type { RundownItem, RundownSession } from "./schema";

export function RundownRow({
  weddingId,
  item,
  sessions,
  members = [],
  clock,
  startsAtLocal,
  canEdit,
}: {
  weddingId: string;
  item: RundownItem;
  sessions: RundownSession[];
  members?: RundownMemberOption[];
  /** Jam yang sudah diformat di zona wedding, atau null. */
  clock: string | null;
  startsAtLocal: string | undefined;
  canEdit: boolean;
}) {
  const t = useTranslations("rundown");
  const [editState, editAction, saving] = useActionState<RundownActionState, FormData>(
    updateRundownItem.bind(null, weddingId, item.id),
    {},
  );
  const [deleteState, deleteAction, deleting] = useActionState<RundownActionState>(
    deleteRundownItem.bind(null, weddingId, item.id),
    {},
  );
  const error = editState.error ?? deleteState.error;
  const picMemberName = item.picMemberId
    ? (members.find((m) => m.id === item.picMemberId)?.name ?? null)
    : null;
  const picLabel = [picMemberName, item.picText].filter(Boolean).join(" · ");

  return (
    <li className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5 shadow-card">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-4">
        <p className="shrink-0 sm:w-28">
          {clock ? (
            <span className="inline-flex rounded-full bg-lime px-3 py-1 text-sm font-bold text-foreground tabular-nums">
              {clock}
            </span>
          ) : (
            <span className="inline-flex rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
              {t("noTime")}
            </span>
          )}
        </p>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="font-semibold">{item.title}</p>
          <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
            {item.durationMin !== null ? (
              <span>{t("duration", { minutes: item.durationMin })}</span>
            ) : null}
            {picLabel ? <span>{t("pic", { name: picLabel })}</span> : null}
            {item.location ? <span>{t("location", { place: item.location })}</span> : null}
          </p>
          {item.notes ? <p className="text-sm">{item.notes}</p> : null}
        </div>
      </div>

      {canEdit ? (
        <details>
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-brand-text transition-opacity hover:opacity-80">
            {t("edit")}
          </summary>
          <div className="flex flex-col gap-4 pt-2">
            <form action={editAction} className="flex flex-col gap-4">
              <RundownFields
                idPrefix={`edit-${item.id}`}
                item={item}
                startsAtLocal={startsAtLocal}
                sessions={sessions}
                members={members}
              />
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
        <p role="alert" className="font-semibold text-soon">
          {t(`errors.${error}`)}
        </p>
      ) : null}
    </li>
  );
}
