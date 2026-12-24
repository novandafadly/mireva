"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { fieldClass } from "@/components/form-styles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createPerson,
  deletePerson,
  setPersonStatus,
  updatePerson,
  type SeserahanActionState,
  type SeserahanError,
} from "./actions";
import type { UniformPerson } from "./queries";
import { buildUniformsCsv, PERSON_STATUSES, summarizeUniforms } from "./schema";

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
  const [editState, editAction, saving] = useActionState<SeserahanActionState, FormData>(
    updatePerson.bind(null, weddingId, person.id),
    {},
  );

  function run(task: () => Promise<SeserahanActionState>) {
    setError(null);
    startTransition(async () => {
      const result = await task();
      if (result.error) setError(result.error);
    });
  }

  return (
    <li className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5 shadow-card">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-semibold">{person.name}</h3>
          <p className="text-sm text-muted-foreground">
            {[person.role, person.size && `${t("size")} ${person.size}`, person.color]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {person.notes ? (
            <p className="mt-0.5 text-xs text-muted-foreground">{person.notes}</p>
          ) : null}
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
            onChange={(event) =>
              run(() => setPersonStatus(weddingId, person.id, event.target.value))
            }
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
                if (window.confirm(t("confirmDelete")))
                  run(() => deletePerson(weddingId, person.id));
              }}
            >
              {t("delete")}
            </Button>
          ) : null}
        </div>
      </div>

      {editable ? (
        <details>
          <summary className="cursor-pointer text-xs font-medium text-brand-text underline underline-offset-4">
            Ubah data / catatan
          </summary>
          <form
            action={editAction}
            className="mt-2 grid gap-2 rounded-2xl border border-border bg-background p-3 sm:grid-cols-[2fr_1.2fr_5rem_1fr]"
          >
            <Input
              name="name"
              required
              maxLength={120}
              defaultValue={person.name}
              aria-label={t("name")}
            />
            <Input name="role" maxLength={80} defaultValue={person.role} aria-label={t("role")} />
            <Input name="size" maxLength={20} defaultValue={person.size} aria-label={t("size")} />
            <Input
              name="color"
              maxLength={40}
              defaultValue={person.color}
              aria-label={t("color")}
            />
            <Input
              name="notes"
              maxLength={500}
              defaultValue={person.notes}
              placeholder="Catatan penjahit (mis. model lengan, meter kain)"
              className="sm:col-span-4"
            />
            <div className="flex items-center gap-2 sm:col-span-4">
              <Button type="submit" size="sm" disabled={saving}>
                Simpan perubahan
              </Button>
              {editState.error ? (
                <span role="alert" className="text-xs font-semibold text-late">
                  {t(`errors.${editState.error}`)}
                </span>
              ) : editState.ok ? (
                <span role="status" className="text-xs font-medium text-brand-text">
                  Tersimpan
                </span>
              ) : null}
            </div>
          </form>
        </details>
      ) : null}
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
  const recap = useMemo(() => summarizeUniforms(people), [people]);

  function handleExportCsv() {
    const csv = buildUniformsCsv(people);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "daftar-seragam-penjahit.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col gap-6">
      {people.length > 0 ? (
        <section className="flex flex-col gap-4 rounded-3xl bg-nav p-6 text-nav-text shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs text-nav-label">Total penerima seragam</p>
              <p className="text-2xl leading-none font-bold text-lime tabular-nums">
                {people.length} orang
              </p>
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={handleExportCsv}>
              <Download aria-hidden="true" className="size-4" strokeWidth={1.6} />
              Ekspor CSV (Penjahit)
            </Button>
          </div>
          <div className="grid gap-4 border-t border-nav-text/15 pt-4 sm:grid-cols-2">
            <div>
              <p className="text-xs text-nav-label">Rekap ukuran</p>
              <p className="mt-1 flex flex-wrap gap-1.5 text-xs">
                {recap.bySize.map(([size, count]) => (
                  <span
                    key={size}
                    className="rounded-full bg-plum-surface px-2.5 py-1 font-medium text-white tabular-nums"
                  >
                    {size}: {count}
                  </span>
                ))}
              </p>
            </div>
            <div>
              <p className="text-xs text-nav-label">Rekap warna</p>
              <p className="mt-1 flex flex-wrap gap-1.5 text-xs">
                {recap.byColor.map(([color, count]) => (
                  <span
                    key={color}
                    className="rounded-full bg-plum-surface px-2.5 py-1 font-medium text-white tabular-nums"
                  >
                    {color}: {count}
                  </span>
                ))}
              </p>
            </div>
          </div>
        </section>
      ) : null}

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
          <div className="flex flex-col gap-1.5 sm:col-span-5">
            <label htmlFor="person-notes" className="text-sm font-medium">
              Catatan penjahit (opsional)
            </label>
            <Input
              id="person-notes"
              name="notes"
              maxLength={500}
              placeholder="Mis. model kebaya/beskap, kebutuhan meter kain"
              disabled={pending}
            />
          </div>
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
