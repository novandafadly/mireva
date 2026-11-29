import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ALLOWED_MIME_TYPES,
  attachmentPath,
  isAttachmentPath,
  MAX_ATTACHMENT_BYTES,
  mimeTypeFor,
  uploadRequestSchema,
} from "./schema";

const WEDDING = "11111111-1111-4111-8111-111111111111";
const ITEM = "22222222-2222-4222-8222-222222222222";
const FILE = "33333333-3333-4333-8333-333333333333";

const migration = readFileSync(
  new URL("../../../supabase/migrations/20261129000100_attachments.sql", import.meta.url),
  "utf8",
);

describe("batas lampiran sama dengan bucket di migrasi", () => {
  it("daftar tipe file identik", () => {
    const array = /array\[([\s\S]*?)\]\s*\)\s*on conflict/.exec(migration)?.[1] ?? "";
    const inMigration = [...array.matchAll(/'([^']+)'/g)].map((match) => match[1]);
    expect(inMigration.sort()).toEqual([...ALLOWED_MIME_TYPES].sort());
  });

  it("ukuran maksimal identik", () => {
    expect(migration).toContain(`'wedding-files', 'wedding-files', false, ${MAX_ATTACHMENT_BYTES}`);
  });
});

describe("mimeTypeFor", () => {
  it("memakai tipe dari browser bila diizinkan", () => {
    expect(mimeTypeFor("a.bin", "application/pdf")).toBe("application/pdf");
  });

  it("menebak dari ekstensi bila browser tidak mengisi tipe", () => {
    expect(mimeTypeFor("Foto.HEIC", "")).toBe("image/heic");
    expect(mimeTypeFor("berkas.docx", "application/octet-stream")).toBe(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
  });

  it("menolak HTML, SVG, dan tipe lain", () => {
    expect(mimeTypeFor("x.html", "text/html")).toBeNull();
    expect(mimeTypeFor("x.svg", "image/svg+xml")).toBeNull();
    expect(mimeTypeFor("tanpa-ekstensi", "")).toBeNull();
  });

  it("tidak mempercayai ekstensi bila browser menyebut tipe terlarang", () => {
    expect(mimeTypeFor("x.pdf", "text/html")).toBeNull();
  });
});

describe("uploadRequestSchema", () => {
  const valid = { fileName: "KTP.pdf", mimeType: "application/pdf", size: 1000 };

  it("menerima permintaan yang sah", () => {
    expect(uploadRequestSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    ["file kosong", { ...valid, size: 0 }],
    ["file terlalu besar", { ...valid, size: MAX_ATTACHMENT_BYTES + 1 }],
    ["tipe tidak diizinkan", { ...valid, mimeType: "text/html" }],
    ["nama kosong", { ...valid, fileName: "   " }],
    ["nama terlalu panjang", { ...valid, fileName: "a".repeat(201) }],
  ])("menolak %s", (_label, input) => {
    expect(uploadRequestSchema.safeParse(input).success).toBe(false);
  });
});

describe("path objek", () => {
  const path = attachmentPath(WEDDING, ITEM, FILE, "application/pdf");

  it("diawali wedding_id dan modul, tanpa nama file asli", () => {
    expect(path).toBe(`${WEDDING}/planning/${ITEM}/${FILE}.pdf`);
  });

  it("hanya menerima path milik wedding dan tugas yang sama", () => {
    expect(isAttachmentPath(path, WEDDING, ITEM)).toBe(true);
    expect(isAttachmentPath(path, ITEM, ITEM)).toBe(false);
    expect(isAttachmentPath(path, WEDDING, FILE)).toBe(false);
    expect(isAttachmentPath(`${WEDDING}/planning/${ITEM}/../x.pdf`, WEDDING, ITEM)).toBe(false);
    expect(isAttachmentPath(`${path}/lagi`, WEDDING, ITEM)).toBe(false);
  });
});
