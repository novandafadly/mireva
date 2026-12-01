import { describe, expect, it } from "vitest";
import { guessColumnMapping, mapParsedRows, parseCsvText } from "./import-parser";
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
