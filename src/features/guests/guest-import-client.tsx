"use client";

import { useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { fieldClass } from "@/components/form-styles";
import { Button } from "@/components/ui/button";
import { csvCell } from "@/features/finance/labels";
import { importGuestsBatch, type GuestActionState } from "./actions";
import {
  guessColumnMapping,
  mapParsedRows,
  parseCsvText,
  parseExcelArrayBuffer,
  type ColumnField,
  type ColumnMapping,
  type ParsedSheet,
} from "./import-parser";
import type { EventSessionDetail } from "./queries";
import { detectImportDuplicates } from "./schema";
import { initialSessionSelection, needsSessionChoice } from "./session-choice";

const MAPPING_FIELDS: ColumnField[] = [
  "name",
  "phone",
  "groupName",
  "category",
  "side",
  "paxQuota",
  "notes",
];

function buildSampleGuestCsv(): string {
  const header = ["Nama", "Nomor HP", "Pihak", "Kategori", "Kuota", "Grup"].map(csvCell);
  const rows = [
    ["Budi Santoso & Keluarga", "081234567890", "pria", "keluarga", 2, "Keluarga Besar"],
    ["Rina Wijaya", "081298765432", "wanita", "reguler", 1, "Teman Kuliah"],
  ].map((row) => row.map(csvCell).join(","));
  return `\uFEFF${[header.join(","), ...rows].join("\r\n")}`;
}

function downloadSampleGuestCsv() {
  const blob = new Blob([buildSampleGuestCsv()], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "contoh-impor-tamu.csv";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function GuestImportClient({
  weddingId,
  existing,
  sessions,
}: {
  weddingId: string;
  existing: { nameNormalized: string; phoneNormalized: string | null }[];
  sessions: EventSessionDetail[];
}) {
  const t = useTranslations("guests");
  const [sheet, setSheet] = useState<ParsedSheet | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [excludedIndexes, setExcludedIndexes] = useState<Set<number>>(new Set());
  const [selectedSessions, setSelectedSessions] = useState<Set<string>>(() =>
    initialSessionSelection(sessions.map((s) => s.id)),
  );
  const [parseError, setParseError] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [result, setResult] = useState<GuestActionState | null>(null);
  const [importing, startImport] = useTransition();

  const mapped = useMemo(() => {
    if (!sheet || !mapping) return [];
    const rows = mapParsedRows(sheet.rows, mapping, sheet.firstDataRow);
    const dupFlags = detectImportDuplicates(
      rows.map((r) => r.data),
      existing,
    );
    return rows.map((row, idx) => ({
      ...row,
      duplicate: dupFlags[idx] ?? null,
    }));
  }, [sheet, mapping, existing]);

  const counts = useMemo(() => {
    let duplicates = 0;
    let invalid = 0;
    let ready = 0;
    mapped.forEach((row, index) => {
      if (row.error) {
        invalid += 1;
        return;
      }
      if (row.duplicate) duplicates += 1;
      if (!excludedIndexes.has(index)) ready += 1;
    });
    return { total: mapped.length, duplicates, invalid, ready };
  }, [mapped, excludedIndexes]);

  async function handleFileChange(file: File | undefined) {
    if (!file) return;
    setParseError(false);
    setResult(null);
    setParsing(true);
    try {
      const lower = file.name.toLowerCase();
      let parsed: ParsedSheet;
      if (lower.endsWith(".xlsx")) {
        const buffer = await file.arrayBuffer();
        parsed = await parseExcelArrayBuffer(buffer);
      } else {
        const text = await file.text();
        parsed = parseCsvText(text);
      }
      if (parsed.headers.length === 0) {
        setParseError(true);
        setSheet(null);
        setMapping(null);
      } else {
        const guessed = guessColumnMapping(parsed.headers, parsed.rows);
        setSheet(parsed);
        setMapping(guessed);
        // Secara bawaan, lewati baris duplikat (user tetap bisa menyertakannya).
        const initialMapped = mapParsedRows(parsed.rows, guessed, parsed.firstDataRow);
        const dupFlags = detectImportDuplicates(
          initialMapped.map((r) => r.data),
          existing,
        );
        const initialExcluded = new Set<number>();
        dupFlags.forEach((flag, idx) => {
          if (flag !== null) initialExcluded.add(idx);
        });
        setExcludedIndexes(initialExcluded);
      }
    } catch {
      setParseError(true);
      setSheet(null);
      setMapping(null);
    } finally {
      setParsing(false);
    }
  }

  function skipAllDuplicates() {
    const next = new Set(excludedIndexes);
    mapped.forEach((row, idx) => {
      if (row.duplicate) next.add(idx);
    });
    setExcludedIndexes(next);
  }

  function keepAllDuplicates() {
    const next = new Set(excludedIndexes);
    mapped.forEach((row, idx) => {
      if (row.duplicate) next.delete(idx);
    });
    setExcludedIndexes(next);
  }

  const sessionChoiceMissing = needsSessionChoice(sessions.length, selectedSessions.size);
  const chosenSessionNames = sessions.filter((s) => selectedSessions.has(s.id)).map((s) => s.name);

  function submitImport() {
    if (sessionChoiceMissing) return;
    const rowsToSubmit = mapped
      .filter((row, idx) => !row.error && !excludedIndexes.has(idx))
      .map((row) => row.data);
    if (rowsToSubmit.length === 0) return;

    setResult(null);
    startImport(async () => {
      const res = await importGuestsBatch(weddingId, {
        rows: rowsToSubmit,
        sessionIds: [...selectedSessions],
      });
      setResult(res);
      if (res.saved) {
        setSheet(null);
        setMapping(null);
      }
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="guest-import-file" className="text-sm font-semibold">
            {t("import.selectFile")}
          </label>
          <Button type="button" variant="outline" size="sm" onClick={downloadSampleGuestCsv}>
            Unduh contoh CSV
          </Button>
        </div>
        <input
          id="guest-import-file"
          type="file"
          accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          disabled={parsing || importing}
          className="min-h-11 text-sm file:mr-3 file:h-10 file:cursor-pointer file:rounded-full file:border file:border-border file:bg-muted file:px-4 file:text-sm file:font-semibold file:text-foreground hover:file:bg-btn-soft"
          onChange={(event) => {
            void handleFileChange(event.target.files?.[0]);
          }}
        />
        {parsing ? <p className="text-sm text-muted-foreground">{t("import.parsing")}</p> : null}
        {parseError ? (
          <p role="alert" className="text-sm font-semibold text-soon">
            {t("import.parseError")}
          </p>
        ) : null}
        {result?.error ? (
          <p role="alert" className="text-sm font-semibold text-soon">
            {t(`errors.${result.error}`)}
          </p>
        ) : null}
        {result?.saved ? (
          <p role="status" className="text-sm font-semibold text-brand-text">
            {t("import.success", { count: result.importedCount ?? 0 })}
          </p>
        ) : null}
      </div>

      {sheet && mapping ? (
        <>
          <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card">
            <h2 className="font-heading text-2xl leading-none font-normal tracking-[-0.015em]">
              {t("import.mappingTitle")}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {MAPPING_FIELDS.map((field) => (
                <div key={field} className="flex flex-col gap-1">
                  <label htmlFor={`map-${field}`} className="text-sm font-medium">
                    {t(`import.fields.${field}`)}
                  </label>
                  <select
                    id={`map-${field}`}
                    value={mapping[field] === null ? "" : String(mapping[field])}
                    onChange={(event) => {
                      const val = event.target.value;
                      setMapping({
                        ...mapping,
                        [field]: val === "" ? null : Number(val),
                      });
                    }}
                    className={`${fieldClass} h-12`}
                  >
                    <option value="">{t("import.ignoreColumn")}</option>
                    {sheet.headers.map((header, idx) => (
                      <option key={`${header}-${idx}`} value={String(idx)}>
                        {header}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </section>

          {sessions.length > 0 ? (
            <section className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-6 shadow-card">
              <h2 className="font-heading text-2xl leading-none font-normal tracking-[-0.015em]">
                {t("import.sessionsTitle")}
              </h2>
              {sessions.length > 1 ? (
                <p className="text-sm text-muted-foreground">{t("import.sessionsRequiredHint")}</p>
              ) : null}
              <div className="flex flex-wrap gap-4">
                {sessions.map((session) => (
                  <label key={session.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={selectedSessions.has(session.id)}
                      onChange={(event) => {
                        const next = new Set(selectedSessions);
                        if (event.target.checked) next.add(session.id);
                        else next.delete(session.id);
                        setSelectedSessions(next);
                      }}
                      className="size-4 accent-primary"
                    />
                    <span>{session.name}</span>
                  </label>
                ))}
              </div>
              <p role="status" className="text-sm font-semibold">
                {sessionChoiceMissing
                  ? t("import.sessionsNone")
                  : t("import.sessionsSummary", {
                      count: counts.ready,
                      sessions: chosenSessionNames.join(", "),
                    })}
              </p>
            </section>
          ) : null}

          <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-heading text-2xl leading-none font-normal tracking-[-0.015em]">
                  {t("import.previewTitle")}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">{t("import.summary", counts)}</p>
              </div>
              {counts.duplicates > 0 ? (
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={skipAllDuplicates}>
                    {t("import.skipAllDuplicates")}
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={keepAllDuplicates}>
                    {t("import.keepAllDuplicates")}
                  </Button>
                </div>
              ) : null}
            </div>

            {mapped.length > 200 ? (
              <p
                role="status"
                className="rounded-2xl border border-soon/30 bg-soon-wash px-4 py-3 text-xs font-medium text-soon"
              >
                Pratinjau hanya menampilkan 200 baris pertama dari {mapped.length} baris. Semua{" "}
                {counts.ready} baris valid yang dicentang tetap akan diimpor.
              </p>
            ) : null}

            <div className="max-h-96 overflow-auto rounded-2xl border border-border">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="sticky top-0 bg-nav text-nav-text">
                  <tr className="text-xs font-semibold">
                    <th className="px-3 py-2.5">{t("import.includeRow")}</th>
                    <th className="px-3 py-2.5">#</th>
                    <th className="px-3 py-2.5">{t("form.name")}</th>
                    <th className="px-3 py-2.5">{t("form.phone")}</th>
                    <th className="px-3 py-2.5">{t("form.side")}</th>
                    <th className="px-3 py-2.5">{t("form.paxQuota")}</th>
                    <th className="px-3 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {mapped.slice(0, 200).map((row, index) => {
                    const checked = !row.error && !excludedIndexes.has(index);
                    return (
                      <tr key={row.rowIndex} className="border-b border-line-2 last:border-b-0">
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            disabled={Boolean(row.error)}
                            checked={checked}
                            aria-label={`${t("import.includeRow")} #${row.rowIndex}`}
                            onChange={(event) => {
                              const next = new Set(excludedIndexes);
                              if (event.target.checked) next.delete(index);
                              else next.add(index);
                              setExcludedIndexes(next);
                            }}
                            className="size-4 accent-primary"
                          />
                        </td>
                        <td className="px-3 py-2.5 tabular-nums text-muted-foreground">
                          {row.rowIndex}
                        </td>
                        <td className="px-3 py-2.5 font-medium">{row.data.name || "—"}</td>
                        <td className="px-3 py-2.5 text-muted-foreground">
                          {row.data.phone ?? "—"}
                        </td>
                        <td className="px-3 py-2.5">{t(`sides.${row.data.side}`)}</td>
                        <td className="px-3 py-2.5 tabular-nums">{row.data.paxQuota}</td>
                        <td className="px-3 py-2.5 text-xs">
                          {row.error ? (
                            <span className="inline-flex rounded-full bg-late-wash px-2.5 py-0.5 font-semibold text-late">
                              {t("import.invalidMissingName")}
                            </span>
                          ) : row.duplicate === "in_db" ? (
                            <span className="inline-flex rounded-full bg-soon-wash px-2.5 py-0.5 font-semibold text-soon">
                              {t("import.duplicateDb")}
                            </span>
                          ) : row.duplicate === "in_file" ? (
                            <span className="inline-flex rounded-full bg-soon-wash px-2.5 py-0.5 font-semibold text-soon">
                              {t("import.duplicateFile")}
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full bg-ok-wash px-2.5 py-0.5 font-semibold text-ok">
                              {t("import.statusUnique")}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div>
              <Button
                type="button"
                disabled={importing || counts.ready === 0 || sessionChoiceMissing}
                onClick={submitImport}
              >
                {importing ? t("import.importing") : t("import.submit", { count: counts.ready })}
              </Button>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
