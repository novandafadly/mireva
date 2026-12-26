import { describe, expect, it } from "vitest";
import {
  excelCellToString,
  guessColumnMapping,
  isPlausiblePhone,
  mapParsedRows,
  parseCsvText,
  splitPhoneCell,
} from "./import-parser";
import { detectImportDuplicates } from "./schema";

describe("import-parser (CSV klien)", () => {
  it("menebak pemetaan kolom Indonesia/Inggris dan memetakan baris dengan benar", () => {
    const csv = [
      "Nama,No HP,Grup,Kategori,Pihak,Pax,Catatan",
      "Budi Santoso,081234567890,Kantor,VIP,Pria,2,Meja depan",
      "Siti Aminah,,Keluarga,Keluarga,Wanita,4,",
    ].join("\n");

    const sheet = parseCsvText(csv);
    expect(sheet.headers).toEqual(["Nama", "No HP", "Grup", "Kategori", "Pihak", "Pax", "Catatan"]);

    const mapping = guessColumnMapping(sheet.headers);
    expect(mapping).toEqual({
      name: 0,
      phone: 1,
      groupName: 2,
      category: 3,
      side: 4,
      paxQuota: 5,
      notes: 6,
    });

    const mapped = mapParsedRows(sheet.rows, mapping);
    expect(mapped).toHaveLength(2);
    expect(mapped[0]).toEqual({
      rowIndex: 2,
      error: null,
      data: {
        name: "Budi Santoso",
        phone: "081234567890",
        groupName: "Kantor",
        category: "vip",
        side: "groom",
        paxQuota: 2,
        notes: "Meja depan",
      },
    });
    expect(mapped[1]?.data).toMatchObject({
      name: "Siti Aminah",
      phone: null,
      category: "family",
      side: "bride",
      paxQuota: 4,
    });
  });

  it("memproses 500 baris CSV dan deteksi duplikat jauh di bawah 5 detik", () => {
    const lines = ["Nama,HP,Pihak,Pax"];
    for (let i = 1; i <= 500; i++) {
      lines.push(`Tamu ${i},0812${String(i).padStart(8, "0")},Pria,2`);
    }

    const start = performance.now();
    const sheet = parseCsvText(lines.join("\n"));
    const mapping = guessColumnMapping(sheet.headers);
    const mapped = mapParsedRows(sheet.rows, mapping);
    const flags = detectImportDuplicates(
      mapped.map((m) => m.data),
      [],
    );
    const elapsedMs = performance.now() - start;

    expect(mapped).toHaveLength(500);
    expect(flags.every((f) => f === null)).toBe(true);
    expect(elapsedMs).toBeLessThan(2000);
  });
});

describe("import-parser: header, sel, dan nomor tidak rapi", () => {
  it("mengenali judul kolom nomor yang umum dipakai", () => {
    for (const header of ["No. WA", "No Telp", "Handphone", "Kontak", "No. HP", "Nomor WhatsApp"]) {
      const mapping = guessColumnMapping(["Nama Tamu", header]);
      expect(mapping.phone, header).toBe(1);
      expect(mapping.name, header).toBe(0);
    }
  });

  it("melewati baris judul di atas tabel dan menjaga nomor baris asli", () => {
    const csv = ["Daftar Tamu Undangan", "Nama,No. WA", "Rina,081234567890"].join("\n");
    const sheet = parseCsvText(csv);
    expect(sheet.headers).toEqual(["Nama", "No. WA"]);
    expect(sheet.rows).toEqual([["Rina", "081234567890"]]);
    const mapped = mapParsedRows(sheet.rows, guessColumnMapping(sheet.headers), sheet.firstDataRow);
    expect(mapped[0]?.rowIndex).toBe(3);
  });

  it("membaca sel teks kaya Excel dan hasil rumus", () => {
    expect(excelCellToString({ richText: [{ text: "08123" }, { text: "45678" }] })).toBe(
      "0812345678",
    );
    expect(excelCellToString({ text: "Budi", hyperlink: "mailto:b@x.id" })).toBe("Budi");
    expect(excelCellToString({ formula: "A1", result: 81234567890 })).toBe("81234567890");
    expect(excelCellToString(null)).toBe("");
  });

  it("dua nomor dalam satu sel: yang pertama jadi nomor utama, sisanya ke catatan", () => {
    const { phone, extras } = splitPhoneCell("0812-3456-7890 / 0857 1111 2222");
    expect(phone).toBe("0812-3456-7890");
    expect(extras).toEqual(["0857 1111 2222"]);

    const mapped = mapParsedRows([["Rina", "081234567890 dan 085711112222", "Meja 1"]], {
      name: 0,
      phone: 1,
      groupName: null,
      category: null,
      side: null,
      paxQuota: null,
      notes: 2,
    });
    expect(mapped[0]?.data.phone).toBe("081234567890");
    expect(mapped[0]?.data.notes).toBe("Meja 1 | Nomor lain: 085711112222");
  });

  it("nomor tidak wajar tidak disimpan sebagai nomor tetapi tetap tercatat", () => {
    expect(isPlausiblePhone("12345")).toBe(false);
    expect(isPlausiblePhone("081234567890")).toBe(true);
    expect(isPlausiblePhone("+14155550123")).toBe(true);
    const mapped = mapParsedRows([["Rina", "123", ""]], {
      name: 0,
      phone: 1,
      groupName: null,
      category: null,
      side: null,
      paxQuota: null,
      notes: 2,
    });
    expect(mapped[0]?.data.phone).toBeNull();
    expect(mapped[0]?.data.notes).toBe("Nomor lain: 123");
  });
});
