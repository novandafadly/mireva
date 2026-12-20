import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import messages from "../../messages/id.json";

/**
 * Nada teks (D-038): layar pasangan memakai "kamu", bukan "Anda". Teks hukum dan
 * halaman untuk tamu tetap formal. Istilah anggaran yang dipakai adalah "Komitmen".
 */
const FORMAL_NAMESPACES = ["legal", "publicInvitation"];

function strings(value: unknown, path: string): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) => strings(child, `${path}.${key}`));
  }
  return [];
}

const couple = Object.entries(messages)
  .filter(([namespace]) => !FORMAL_NAMESPACES.includes(namespace))
  .flatMap(([namespace, value]) => strings(value, namespace));

describe("nada teks aplikasi pasangan", () => {
  it("tidak memakai kata Anda di luar teks hukum dan halaman tamu", () => {
    expect(couple.filter(([, text]) => /\bAnda\b/i.test(text)).map(([path]) => path)).toEqual([]);
  });

  it("memakai Komitmen, bukan Terikat, untuk jumlah yang sudah disepakati", () => {
    expect(couple.filter(([, text]) => /terikat/i.test(text)).map(([path]) => path)).toEqual([]);
    expect(messages.budget.summary.committed).toBe("Komitmen");
  });

  it("halaman pasangan tidak menulis Anda langsung di kode", () => {
    const files = [
      "adat/page.tsx",
      "kado/page.tsx",
      "anggaran/amplop-kado/page.tsx",
      "anggaran/lanjutan/page.tsx",
      "anggaran/pindai-struk/page.tsx",
    ];
    for (const file of files) {
      const source = readFileSync(`src/app/app/w/[weddingId]/${file}`, "utf8");
      expect(source, file).not.toMatch(/\bAnda\b/);
    }
  });
});
