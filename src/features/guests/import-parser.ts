import Papa from "papaparse";
import type { GuestSide } from "@/lib/guests/normalize";
import type { GuestCategory, ImportGuestRow } from "./schema";

export type ColumnField =
  "name" | "phone" | "groupName" | "category" | "side" | "paxQuota" | "notes";

export type ColumnMapping = Record<ColumnField, number | null>;

export type ParsedSheet = {
  headers: string[];
  rows: string[][];
};

const HEADER_HINTS: Record<ColumnField, RegExp> = {
  name: /^(nama|name|tamu|guest)/i,
  phone: /^(hp|no\.?\s*hp|wa|whatsapp|telepon|telp|phone|nomor)/i,
  groupName: /^(grup|group|kelompok|lingkaran|instansi|kantor)/i,
  category: /^(kategori|category|tipe|jenis)/i,
  side: /^(pihak|side|keluarga)/i,
  paxQuota: /^(pax|kuota|jumlah|kursi|orang|qty)/i,
  notes: /^(catatan|notes?|keterangan|info)/i,
};

export function guessColumnMapping(headers: readonly string[]): ColumnMapping {
  const mapping: ColumnMapping = {
    name: null,
    phone: null,
    groupName: null,
    category: null,
    side: null,
    paxQuota: null,
    notes: null,
  };

  const fields = Object.keys(HEADER_HINTS) as ColumnField[];
  headers.forEach((rawHeader, index) => {
    const header = rawHeader.trim();
    for (const field of fields) {
      if (mapping[field] === null && HEADER_HINTS[field].test(header)) {
        mapping[field] = index;
        break;
      }
    }
  });

  // Fallback: jika kolom nama tidak terdeteksi, pilih kolom pertama.
  if (mapping.name === null && headers.length > 0) {
    mapping.name = 0;
  }
  return mapping;
}

export function parseCsvText(csvText: string): ParsedSheet {
  const parsed = Papa.parse<string[]>(csvText, {
    header: false,
    skipEmptyLines: "greedy",
  });
  const rows = parsed.data
    .map((row) => row.map((cell) => (cell ?? "").trim()))
    .filter((row) => row.some((cell) => cell !== ""));
  if (rows.length === 0) return { headers: [], rows: [] };
  const [headerRow, ...dataRows] = rows;
  return {
    headers: headerRow!.map((cell, index) => cell || `Kolom ${index + 1}`),
    rows: dataRows,
  };
}

/**
 * Lazy-load ExcelJS hanya saat pengguna mengimpor file .xlsx di browser (D-017).
 * File mentah tidak pernah dikirim ke server.
 */
export async function parseExcelArrayBuffer(buffer: ArrayBuffer): Promise<ParsedSheet> {
  const ExcelJS = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) return { headers: [], rows: [] };

  const allRows: string[][] = [];
  sheet.eachRow({ includeEmpty: false }, (row) => {
    const values = row.values;
    if (!Array.isArray(values)) return;
    // ExcelJS row.values menggunakan indeks 1-based (index 0 kosong).
    const cells = values.slice(1).map((cell) => {
      if (cell === null || cell === undefined) return "";
      if (typeof cell === "object" && "text" in cell && typeof cell.text === "string") {
        return cell.text.trim();
      }
      if (typeof cell === "object" && "result" in cell && cell.result !== undefined) {
        return String(cell.result).trim();
      }
      return String(cell).trim();
    });
    if (cells.some((c) => c !== "")) allRows.push(cells);
  });

  if (allRows.length === 0) return { headers: [], rows: [] };
  const [headerRow, ...dataRows] = allRows;
  return {
    headers: headerRow!.map((cell, index) => cell || `Kolom ${index + 1}`),
    rows: dataRows,
  };
}

function mapCategory(raw: string): GuestCategory {
  const value = raw.trim().toLowerCase();
  if (value === "vip") return "vip";
  if (value === "family" || value === "keluarga") return "family";
  return "regular";
}

function mapSide(raw: string): GuestSide {
  const value = raw.trim().toLowerCase();
  if (value === "groom" || value === "pria" || value === "cpp" || value === "laki-laki") {
    return "groom";
  }
  if (value === "bride" || value === "wanita" || value === "cpw" || value === "perempuan") {
    return "bride";
  }
  return "both";
}

function mapPaxQuota(raw: string): number {
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(parsed, 50);
}

export type MappedImportRow = {
  rowIndex: number;
  data: ImportGuestRow;
  error: "missingName" | null;
};

export function mapParsedRows(
  rows: readonly string[][],
  mapping: ColumnMapping,
): MappedImportRow[] {
  const read = (row: readonly string[], col: number | null) =>
    col === null ? "" : (row[col] ?? "").trim();

  return rows.map((row, index) => {
    const name = read(row, mapping.name).slice(0, 120);
    const phoneRaw = read(row, mapping.phone).slice(0, 40);
    const groupName = read(row, mapping.groupName).slice(0, 80);
    const category = mapCategory(read(row, mapping.category));
    const side = mapSide(read(row, mapping.side));
    const paxQuota = mapPaxQuota(read(row, mapping.paxQuota));
    const notes = read(row, mapping.notes).slice(0, 500);

    return {
      rowIndex: index + 2, // baris ke-1 adalah header
      data: {
        name,
        phone: phoneRaw === "" ? null : phoneRaw,
        groupName,
        category,
        side,
        paxQuota,
        notes,
      },
      error: name === "" ? "missingName" : null,
    };
  });
}
