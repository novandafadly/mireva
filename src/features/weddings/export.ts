/** Kolom internal/hash/secret yang tidak pernah boleh ikut diekspor ke pemilik data. */
const STRIPPED_EXPORT_KEYS = new Set([
  "pin_hash",
  "token_hash",
  "session_token_hash",
  "invite_token",
  "qr_token",
  "payment_url",
]);

/** Seluruh tabel data milik wedding (Phase 1–3) yang disertakan dalam ekspor UU PDP. */
export const WEDDING_EXPORT_TABLES = [
  // Phase 1
  "wedding_members",
  "event_sessions",
  "checklist_items",
  "rundown_items",
  "budget_categories",
  "budget_items",
  "payments",
  "vendors",
  "vendor_offers",
  "guest_groups",
  "guests",
  "guest_sessions",
  "invitations",
  "rsvps",
  "guest_messages",
  "checkins",
  "gifts",
  "attachments",
  // Phase 2
  "notifications",
  "registry_items",
  "registry_claims",
  "parties",
  "budget_item_shares",
  "contributions",
  "guest_simulations",
  "savings_goals",
  "savings_deposits",
  "receipt_scans",
  // Phase 3
  "orders",
  "addons",
  "moodboards",
  "moodboard_images",
  "seserahan_items",
  "uniform_people",
  "album_photos",
  "thank_you_messages",
  "ai_threads",
  "ai_messages",
  "ai_actions",
] as const;

/** Tabel internal keamanan/operasional berkolom wedding_id yang sengaja tidak diekspor. */
export const EXCLUDED_WEDDING_EXPORT_TABLES = [
  "crew_access",
  "crew_devices",
  "wedding_invites",
  "audit_logs",
  "ai_usage",
  "planning_activity",
] as const;

const EXCLUDED_TABLE_SET = new Set<string>(EXCLUDED_WEDDING_EXPORT_TABLES);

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
    if (EXCLUDED_TABLE_SET.has(tableName)) continue;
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
