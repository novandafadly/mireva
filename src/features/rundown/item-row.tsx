"use client";

import { useActionState, useState, useTransition } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  deleteRundownItem,
  moveRundownItem,
  updateRundownItem,
  type RundownActionState,
} from "./actions";
import { RundownFields, type RundownMemberOption } from "./item-fields";
import type { RundownItem, RundownSession } from "./schema";

export function RundownRow({
  weddingId,
  item,
  sessions,
  members = [],
  clock,
  endClock,
  hasConflict = false,
  canMoveUp = false,
  canMoveDown = false,
  startsAtLocal,
  canEdit,
}: {
  weddingId: string;
  item: RundownItem;
  sessions: RundownSession[];
  members?: RundownMemberOption[];
  /** Jam yang sudah diformat di zona wedding, atau null. */
  clock: string | null;
  endClock?: string | null;
  hasConflict?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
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
  const [moveError, setMoveError] = useState<RundownActionState["error"]>();
  const [moving, startMove] = useTransition();
  const error = moveError ?? editState.error ?? deleteState.error;
  const picMemberName = item.picMemberId
    ? (members.find((m) => m.id === item.picMemberId)?.name ?? null)
    : null;
  const picLabel = [picMemberName, item.picText].filter(Boolean).join(" · ");

  function move(direction: "up" | "down") {
    setMoveError(undefined);
    startMove(async () => {
      const res = await moveRundownItem(weddingId, item.id, direction);
      if (res.error) setMoveError(res.error);
    });
  }

  return (
    <li className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5 shadow-card">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-4">
          <div className="flex shrink-0 flex-col gap-1 sm:w-32">
            {clock ? (
              <span className="inline-flex self-start rounded-full bg-lime px-3 py-1 text-sm font-bold text-foreground tabular-nums">
                {clock}
              </span>
            ) : (
              <span className="inline-flex self-start rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                {t("noTime")}
              </span>
            )}
            {endClock ? (
              <span className="text-xs text-muted-foreground tabular-nums">s.d. {endClock}</span>
            ) : null}
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold">{item.title}</p>
              {hasConflict ? (
                <span className="rounded-full bg-soon-wash px-2 py-0.5 text-[11px] font-semibold text-soon">
                  Bentrok jadwal
                </span>
              ) : null}
            </div>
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

        {canEdit && (canMoveUp || canMoveDown) ? (
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={`Naikkan "${item.title}"`}
              disabled={!canMoveUp || moving}
              onClick={() => move("up")}
            >
              <ArrowUp aria-hidden="true" className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={`Turunkan "${item.title}"`}
              disabled={!canMoveDown || moving}
              onClick={() => move("down")}
            >
              <ArrowDown aria-hidden="true" className="size-3.5" />
            </Button>
          </div>
        ) : null}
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
