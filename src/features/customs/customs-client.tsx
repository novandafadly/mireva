"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  importCustomTemplateToChecklist,
  updateWeddingCustoms,
  type CustomsActionState,
} from "./actions";
import type { CustomKey, PresentedCustomTemplate } from "./render";

export function CustomsManagerClient({
  weddingId,
  initialSelected,
  templates,
  importedKeys,
  isOwner,
  canEditPlanning,
}: {
  weddingId: string;
  initialSelected: CustomKey[];
  templates: PresentedCustomTemplate[];
  importedKeys: string[];
  isOwner: boolean;
  canEditPlanning: boolean;
}) {
  const [selected, setSelected] = useState<CustomKey[]>(initialSelected);
  const [state, saveAction, pending] = useActionState<CustomsActionState, FormData>(
    updateWeddingCustoms.bind(null, weddingId),
    {},
  );

  const importedSet = new Set(importedKeys);
  const visibleTemplates =
    selected.length > 0 ? templates.filter((t) => selected.includes(t.customKey)) : templates;

  return (
    <div className="flex flex-col gap-6">
      <form
        action={saveAction}
        className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-card"
      >
        <div>
          <h2 className="font-heading text-lg font-extrabold">Pilih adat pernikahan (maks. 2)</h2>
          <p className="text-sm text-muted-foreground">
            {isOwner
              ? "Centang hingga 2 adat untuk menampilkan panduan dan mengimpor persiapan ke checklist."
              : "Hanya owner yang dapat mengubah pilihan adat utama wedding."}
          </p>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {templates.map((tpl) => {
            const checked = selected.includes(tpl.customKey);
            const disabled = !isOwner || pending || (!checked && selected.length >= 2);
            return (
              <label
                key={tpl.customKey}
                className="flex items-center gap-2 rounded-xl border bg-background px-3 py-2.5 text-sm"
              >
                <input
                  type="checkbox"
                  name="customs"
                  value={tpl.customKey}
                  checked={checked}
                  disabled={disabled}
                  onChange={() => {
                    setSelected((prev) =>
                      prev.includes(tpl.customKey)
                        ? prev.filter((k) => k !== tpl.customKey)
                        : prev.length < 2
                          ? [...prev, tpl.customKey]
                          : prev,
                    );
                  }}
                />
                <span className="font-medium">{tpl.title}</span>
              </label>
            );
          })}
        </div>

        {state.error ? (
          <p role="alert" className="text-sm font-semibold text-soon">
            {state.error}
          </p>
        ) : null}
        {state.message ? (
          <p role="status" className="text-sm text-brand-text">
            {state.message}
          </p>
        ) : null}

        {isOwner ? (
          <Button type="submit" disabled={pending} className="sm:self-start">
            Simpan pilihan adat
          </Button>
        ) : null}
      </form>

      <div className="flex flex-col gap-4">
        {visibleTemplates.map((tpl) => {
          const importedCount = tpl.items.filter((item) =>
            importedSet.has(`adat:${tpl.customKey}:${item.key}`),
          ).length;
          const allImported = tpl.items.length > 0 && importedCount >= tpl.items.length;

          return (
            <section
              key={tpl.customKey}
              className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-card"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-heading text-xl font-extrabold">{tpl.title}</h3>
                    <span
                      className={
                        tpl.isDraft
                          ? "rounded-full border border-soon/40 bg-soon/10 px-2.5 py-0.5 text-xs font-semibold text-soon"
                          : "rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-brand-text"
                      }
                    >
                      {tpl.statusBadge}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">{tpl.summary}</p>
                </div>

                {canEditPlanning ? (
                  <form
                    action={importCustomTemplateToChecklist.bind(null, weddingId, tpl.customKey)}
                  >
                    <Button type="submit" variant={allImported ? "outline" : "default"} size="sm">
                      {allImported
                        ? "Sudah diimpor ke Checklist"
                        : `Impor ${tpl.items.length} item ke Checklist`}
                    </Button>
                  </form>
                ) : null}
              </div>

              <p className="rounded-xl border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
                <strong>Catatan Verifikasi:</strong> {tpl.disclaimer}
              </p>

              <ul className="grid gap-2.5 sm:grid-cols-2">
                {tpl.items.map((item) => (
                  <li key={item.key} className="rounded-xl border bg-background p-3.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold">{item.title}</p>
                      <span className="rounded bg-muted px-2 py-0.5 font-mono text-[11px] uppercase">
                        {item.stage}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
