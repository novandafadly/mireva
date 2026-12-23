"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { addChecklistItem, type ChecklistActionState } from "./actions";
import { ItemFields, type AssigneeOption } from "./item-fields";

export function AddItemForm({
  weddingId,
  assignees,
}: {
  weddingId: string;
  assignees: AssigneeOption[];
}) {
  const t = useTranslations("checklist");
  const [state, formAction, pending] = useActionState<ChecklistActionState, FormData>(
    addChecklistItem.bind(null, weddingId),
    {},
  );
  return (
    <details className="rounded-3xl border border-border bg-card shadow-card">
      <summary className="flex min-h-14 cursor-pointer items-center px-5 font-semibold transition-opacity hover:opacity-80 md:px-6">
        {t("add")}
      </summary>
      <form action={formAction} className="flex flex-col gap-4 border-t border-line-2 p-5 md:p-6">
        <ItemFields idPrefix="new-item" assignees={assignees} />
        {state.error ? (
          <p role="alert" className="font-semibold text-soon">
            {t(`errors.${state.error}`)}
          </p>
        ) : null}
        <Button type="submit" className="sm:self-start" disabled={pending}>
          {t("addSubmit")}
        </Button>
      </form>
    </details>
  );
}
