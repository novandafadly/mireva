"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { addRundownItem, type RundownActionState } from "./actions";
import { RundownFields, type RundownMemberOption } from "./item-fields";
import type { RundownSession } from "./schema";

export function AddRundownItemForm({
  weddingId,
  sessions,
  members = [],
}: {
  weddingId: string;
  sessions: RundownSession[];
  members?: RundownMemberOption[];
}) {
  const t = useTranslations("rundown");
  const [state, formAction, pending] = useActionState<RundownActionState, FormData>(
    addRundownItem.bind(null, weddingId),
    {},
  );
  return (
    <details className="rounded-3xl border border-border bg-card shadow-card">
      <summary className="flex min-h-14 cursor-pointer items-center px-5 font-semibold transition-opacity hover:opacity-80 md:px-6">
        {t("add")}
      </summary>
      <form action={formAction} className="flex flex-col gap-4 border-t border-line-2 p-5 md:p-6">
        <RundownFields idPrefix="new-rundown" sessions={sessions} members={members} />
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
