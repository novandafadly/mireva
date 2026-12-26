import Papa from "papaparse";
import { normalizeGuestPhone, type GuestSide } from "@/lib/guests/normalize";
import type { GuestCategory, ImportGuestRow } from "./schema";

export type ColumnField =
  "name" | "phone" | "groupName" | "category" | "side" | "paxQuota" | "notes";

export type ColumnMapping = Record<ColumnField, number | null>;

export type ParsedSheet = {
  headers: string[];
  rows: string[][];
  /** Nomor baris (1-based) data pertama di berkas asli, setelah baris judul dilewati. */
  firstDataRow?: number;
};

const HEADER_HINTS: Record<ColumnField, RegExp> = {
  name: /^(nama|name|tamu|guest)/i,
  // Judul nomor telepon yang jelas. "Nomor" polos ada di WEAK_PHONE_HEADER, karena sering berarti
  // nomor urut.
  phone:
    /^(hp|no\.?\s*(hp|wa|whatsapp|telp|tlp|telepon|handphone|ponsel)|nomor\s*(hp|wa|whatsapp|telp|tlp|telepon|handphone|ponsel)|wa|whatsapp|telepon|telp|tlp|phone|handphone|ponsel|mobile|kontak|contact)/i,
  groupName: /^(grup|group|kelompok|lingkaran|instansi|kantor)/i,
  category: /^(kategori|category|tipe|jenis)/i,
  side: /^(pihak|side|keluarga)/i,
  paxQuota: /^(pax|kuota|jumlah|kursi|orang|qty)/i,
  notes: /^(catatan|notes?|keterangan|info)/i,
};

const WEAK_PHONE_HEADER = /^nomor(?!\s*(urut|undangan|meja|kursi|antre|antri|tamu))/i;

/** Kolom nomor urut: semua isinya bilangan bulat pendek (1, 2, 3, ...). */
function looksLikeSequence(rows: readonly string[][], index: number): boolean {
  const values = rows.map((row) => (row[index] ?? "").trim()).filter((value) => value !== "");
  return values.length > 0 && values.every((value) => /^\d{1,3}\.?$/.test(value));
}

export function guessColumnMapping(
  headers: readonly string[],
  rows: readonly string[][] = [],
): ColumnMapping {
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

  // "Nomor" polos dipakai sebagai nomor telepon hanya bila tidak ada kolom telepon yang jelas,
  // dan isinya bukan nomor urut.
  if (mapping.phone === null) {
    const weak = headers.findIndex(
      (header, index) =>
        WEAK_PHONE_HEADER.test(header.trim()) &&
        !Object.values(mapping).includes(index) &&
        !looksLikeSequence(rows, index),
    );
    if (weak >= 0) mapping.phone = weak;
  }

  // Fallback: jika kolom nama tidak terdeteksi, pilih kolom pertama.
  if (mapping.name === null && headers.length > 0) {
    mapping.name = 0;
  }
  return mapping;
}

/**
 * Mengubah baris mentah menjadi lembar. Baris judul di atas tabel ("Daftar Tamu Undangan",
 * tanggal, dan sejenisnya) dilewati: header dicari di 10 baris pertama sebagai baris dengan
 * minimal dua sel terisi yang cocok dengan kolom nama atau nomor.
 */
export function sheetFromRows(allRows: readonly string[][]): ParsedSheet {
  const rows = allRows.filter((row) => row.some((cell) => cell.trim() !== ""));
  if (rows.length === 0) return { headers: [], rows: [] };
  const headerIndex = findHeaderRowIndex(rows);
  const headerRow = rows[headerIndex]!;
  return {
    headers: headerRow.map((cell, index) => cell || `Kolom ${index + 1}`),
    rows: rows.slice(headerIndex + 1),
    firstDataRow: headerIndex + 2,
  };
}

function findHeaderRowIndex(rows: readonly string[][]): number {
  const limit = Math.min(rows.length, 10);
  for (let i = 0; i < limit; i += 1) {
    const cells = rows[i]!.map((cell) => cell.trim());
    const filled = cells.filter((cell) => cell !== "");
    if (filled.length < 2) continue;
    const hitsName = cells.some((cell) => HEADER_HINTS.name.test(cell));
    const hitsPhone = cells.some(
      (cell) => HEADER_HINTS.phone.test(cell) || WEAK_PHONE_HEADER.test(cell),
    );
    if (hitsName || hitsPhone) return i;
  }
  return 0;
}

export function parseCsvText(csvText: string): ParsedSheet {
  const parsed = Papa.parse<string[]>(csvText, {
    header: false,
    skipEmptyLines: "greedy",
  });
  return sheetFromRows(parsed.data.map((row) => row.map((cell) => (cell ?? "").trim())));
}

/** Nilai sel Excel menjadi teks, termasuk teks kaya (richText), tautan, dan hasil rumus. */
export function excelCellToString(cell: unknown): string {
  if (cell === null || cell === undefined) return "";
  if (typeof cell === "string") return cell.trim();
  if (typeof cell === "number" || typeof cell === "boolean") return String(cell);
  if (cell instanceof Date) return cell.toISOString().slice(0, 10);
  if (typeof cell === "object") {
    const obj = cell as Record<string, unknown>;
    if (Array.isArray(obj.richText)) {
      return obj.richText
        .map((part) =>
          part && typeof part === "object" && "text" in part
            ? String((part as { text: unknown }).text)
            : "",
        )
        .join("")
        .trim();
    }
    if (typeof obj.text === "string") return obj.text.trim();
    if (obj.text && typeof obj.text === "object") return excelCellToString(obj.text);
    if ("result" in obj && obj.result !== undefined) return excelCellToString(obj.result);
    if (typeof obj.hyperlink === "string") return obj.hyperlink.trim();
    if ("error" in obj) return "";
  }
  return String(cell).trim();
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
    const cells = values.slice(1).map(excelCellToString);
    if (cells.some((c) => c !== "")) allRows.push(cells);
  });

  return sheetFromRows(allRows);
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

/** Pemisah dua nomor dalam satu sel: garis miring, koma, titik koma, baris baru, "dan", "atau". */
const PHONE_SEPARATOR = /\s*(?:\/|,|;|\n|&|\bdan\b|\batau\b)\s*/i;

/** Nomor yang masuk akal: 8 sampai 15 digit setelah normalisasi (standar E.164). */
export function isPlausiblePhone(raw: string): boolean {
  const normalized = normalizeGuestPhone(raw);
  if (!normalized) return false;
  const digits = normalized.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) return false;
  if (normalized.startsWith("+62")) return digits.length >= 10 && digits.length <= 14;
  return true;
}

/**
 * Memecah isi sel nomor. Nomor pertama yang wajar jadi nomor utama; nomor lain yang wajar dan
 * potongan yang tidak wajar dikembalikan agar masuk catatan, tidak hilang diam-diam.
 */
export function splitPhoneCell(raw: string): { phone: string | null; extras: string[] } {
  const parts = raw
    .split(PHONE_SEPARATOR)
    .map((part) => part.trim())
    .filter((part) => part !== "");
  let phone: string | null = null;
  const extras: string[] = [];
  for (const part of parts) {
    if (phone === null && isPlausiblePhone(part)) phone = part;
    else extras.push(part);
  }
  return { phone, extras };
}

export type MappedImportRow = {
  rowIndex: number;
  data: ImportGuestRow;
  error: "missingName" | null;
};

export function mapParsedRows(
  rows: readonly string[][],
  mapping: ColumnMapping,
  firstDataRow = 2,
): MappedImportRow[] {
  const read = (row: readonly string[], col: number | null) =>
    col === null ? "" : (row[col] ?? "").trim();

  return rows.map((row, index) => {
    const name = read(row, mapping.name).slice(0, 120);
    const { phone, extras } = splitPhoneCell(read(row, mapping.phone));
    const groupName = read(row, mapping.groupName).slice(0, 80);
    const category = mapCategory(read(row, mapping.category));
    const side = mapSide(read(row, mapping.side));
    const paxQuota = mapPaxQuota(read(row, mapping.paxQuota));
    const baseNotes = read(row, mapping.notes);
    const notes = [baseNotes, extras.length > 0 ? `Nomor lain: ${extras.join(", ")}` : ""]
      .filter((part) => part !== "")
      .join(" | ")
      .slice(0, 500);

    return {
      rowIndex: index + firstDataRow,
      data: {
        name,
        phone: phone === null ? null : phone.slice(0, 40),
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
