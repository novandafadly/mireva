"use client";

import { useActionState, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { fieldClass } from "@/components/form-styles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createPerson,
  deletePerson,
  setPersonStatus,
  type SeserahanActionState,
  type SeserahanError,
} from "./actions";
import type { UniformPerson } from "./queries";
import { PERSON_STATUSES } from "./schema";

function PersonRow({
  weddingId,
  person,
  editable,
}: {
  weddingId: string;
  person: UniformPerson;
  editable: boolean;
}) {
  const t = useTranslations("uniforms");
  const [error, setError] = useState<SeserahanError | null>(null);
  const [pending, startTransition] = useTransition();

  function run(task: () => Promise<SeserahanActionState>) {
    setError(null);
    startTransition(async () => {
      const result = await task();
      if (result.error) setError(result.error);
    });
  }

  return (
    <li className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5 shadow-card sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h3 className="font-semibold">{person.name}</h3>
        <p className="text-sm text-muted-foreground">
          {[person.role, person.size && `${t("size")} ${person.size}`, person.color]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {error ? (
          <p role="alert" className="text-sm font-semibold text-late">
            {t(`errors.${error}`)}
          </p>
        ) : null}
      </div>
      <div className="flex items-center gap-2">
        <label className="sr-only" htmlFor={`pstatus-${person.id}`}>
          {t("status")}
        </label>
        <select
          id={`pstatus-${person.id}`}
          value={person.status}
          disabled={!editable || pending}
          onChange={(event) => run(() => setPersonStatus(weddingId, person.id, event.target.value))}
          className={`${fieldClass} h-11 w-auto`}
        >
          {PERSON_STATUSES.map((status) => (
            <option key={status} value={status}>
              {t(`statuses.${status}`)}
            </option>
          ))}
        </select>
        {editable ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => {
              if (window.confirm(t("confirmDelete"))) run(() => deletePerson(weddingId, person.id));
            }}
          >
            {t("delete")}
          </Button>
        ) : null}
      </div>
    </li>
  );
}

export function UniformsWorkspace({
  weddingId,
  people,
  editable,
}: {
  weddingId: string;
  people: UniformPerson[];
  editable: boolean;
}) {
  const t = useTranslations("uniforms");
  const [state, action, pending] = useActionState<SeserahanActionState, FormData>(
    createPerson.bind(null, weddingId),
    {},
  );

  return (
    <div className="flex flex-col gap-6">
      {editable ? (
        <form
          action={action}
          className="grid gap-3 rounded-3xl border border-border bg-card p-5 shadow-card sm:grid-cols-[2fr_1.5fr_5rem_1fr_auto] sm:items-end"
        >
          {(
            [
              ["name", t("name"), 120, true],
              ["role", t("role"), 80, false],
              ["size", t("size"), 20, false],
              ["color", t("color"), 40, false],
            ] as const
          ).map(([field, label, max, required]) => (
            <div key={field} className="flex flex-col gap-1.5">
              <label htmlFor={`person-${field}`} className="text-sm font-medium">
                {label}
              </label>
              <Input
                id={`person-${field}`}
                name={field}
                required={required}
                maxLength={max}
                disabled={pending}
              />
            </div>
          ))}
          <Button type="submit" disabled={pending}>
            {t("add")}
          </Button>
          {state.error ? (
            <p role="alert" className="text-sm font-semibold text-late sm:col-span-5">
              {t(`errors.${state.error}`)}
            </p>
          ) : null}
        </form>
      ) : (
        <p className="text-sm text-muted-foreground">{t("viewOnly")}</p>
      )}

      {people.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-border bg-card/60 p-8 text-center text-sm text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {people.map((person) => (
            <PersonRow key={person.id} weddingId={weddingId} person={person} editable={editable} />
          ))}
        </ul>
      )}
    </div>
  );
}
