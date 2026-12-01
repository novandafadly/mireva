/** Kolom internal/hash/secret yang tidak pernah boleh ikut diekspor ke pemilik data. */
const STRIPPED_EXPORT_KEYS = new Set([
  "pin_hash",
  "token_hash",
  "session_token_hash",
  "invite_token",
  "qr_token",
]);

export type ExportRecord = Record<string, unknown>;

export type WeddingExportBundle = {
  schemaVersion: 1;
  exportedAt: string;
  wedding: ExportRecord;
  tables: Record<string, ExportRecord[]>;
};

function sanitizeRecord(record: ExportRecord): ExportRecord {
  const clean: ExportRecord = {};
  for (const [key, value] of Object.entries(record)) {
    if (STRIPPED_EXPORT_KEYS.has(key)) continue;
    clean[key] = value;
  }
  return clean;
}

export function buildWeddingExportBundle(input: {
  exportedAt: string;
  wedding: ExportRecord;
  tables: Record<string, ExportRecord[]>;
}): WeddingExportBundle {
  const sanitizedTables: Record<string, ExportRecord[]> = {};
  for (const [tableName, rows] of Object.entries(input.tables)) {
    if (tableName === "crew_access" || tableName === "crew_devices") continue;
    sanitizedTables[tableName] = rows.map(sanitizeRecord);
  }
  return {
    schemaVersion: 1,
    exportedAt: input.exportedAt,
    wedding: sanitizeRecord(input.wedding),
    tables: sanitizedTables,
  };
}

function escapeCsvCell(raw: string): string {
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

function stringifyFieldValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

/**
 * Mengubah bundel ekspor wedding menjadi CSV flat (`table,row_id,field,value`)
 * dengan perlindungan CSV formula injection.
 */
export function formatWeddingExportCsv(bundle: WeddingExportBundle): string {
  const lines: string[] = ["table,row_id,field,value"];

  const appendRow = (table: string, row: ExportRecord) => {
    const rowId = typeof row.id === "string" ? row.id : "";
    for (const [field, value] of Object.entries(row)) {
      lines.push(
        [
          escapeCsvCell(table),
          escapeCsvCell(rowId),
          escapeCsvCell(field),
          escapeCsvCell(stringifyFieldValue(value)),
        ].join(","),
      );
    }
  };

  appendRow("wedding", bundle.wedding);
  for (const [tableName, rows] of Object.entries(bundle.tables)) {
    for (const row of rows) {
      appendRow(tableName, row);
    }
  }

  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
