import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ALLOWED_MIME_TYPES,
  attachmentModuleFor,
  attachmentPath,
  fileNameSchema,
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

describe("fileNameSchema", () => {
  it("menerima nama berkas normal", () => {
    expect(fileNameSchema.safeParse("Kontrak Katering 2026.pdf").success).toBe(true);
  });

  it.each([
    ["kosong", "   "],
    ["terlalu panjang", "a".repeat(201)],
    ["slash path separator", "../etc/passwd"],
    ["backslash path separator", "folder\\kontrak.pdf"],
    ["newline control char", "kontrak.pdf\r\nX-Injected: 1"],
    ["null byte control char", "kontrak\u0000.pdf"],
  ])("menolak %s", (_label, value) => {
    expect(fileNameSchema.safeParse(value).success).toBe(false);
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
    ["nama berisi path separator", { ...valid, fileName: "a/b.pdf" }],
  ])("menolak %s", (_label, input) => {
    expect(uploadRequestSchema.safeParse(input).success).toBe(false);
  });
});

describe("path objek generik (checklist_item & vendor)", () => {
  it("memetakan entity_type ke modul Storage", () => {
    expect(attachmentModuleFor("checklist_item")).toBe("planning");
    expect(attachmentModuleFor("vendor")).toBe("vendors");
  });

  it("membentuk path dengan segmen modul sesuai entity_type", () => {
    const checklistPath = attachmentPath(WEDDING, "checklist_item", ITEM, FILE, "application/pdf");
    const vendorPath = attachmentPath(WEDDING, "vendor", ITEM, FILE, "application/pdf");

    expect(checklistPath).toBe(`${WEDDING}/planning/${ITEM}/${FILE}.pdf`);
    expect(vendorPath).toBe(`${WEDDING}/vendors/${ITEM}/${FILE}.pdf`);
  });

  it("hanya menerima path milik wedding, modul/entity_type, dan entitas yang sama", () => {
    const checklistPath = attachmentPath(WEDDING, "checklist_item", ITEM, FILE, "application/pdf");
    const vendorPath = attachmentPath(WEDDING, "vendor", ITEM, FILE, "application/pdf");

    expect(isAttachmentPath(checklistPath, WEDDING, "checklist_item", ITEM)).toBe(true);
    expect(isAttachmentPath(vendorPath, WEDDING, "vendor", ITEM)).toBe(true);
    expect(isAttachmentPath(checklistPath, WEDDING, "vendor", ITEM)).toBe(false);
    expect(isAttachmentPath(vendorPath, WEDDING, "checklist_item", ITEM)).toBe(false);
    expect(isAttachmentPath(vendorPath, ITEM, "vendor", ITEM)).toBe(false);
    expect(isAttachmentPath(vendorPath, WEDDING, "vendor", FILE)).toBe(false);
    expect(isAttachmentPath(`${WEDDING}/vendors/${ITEM}/../x.pdf`, WEDDING, "vendor", ITEM)).toBe(
      false,
    );
    expect(isAttachmentPath(`${vendorPath}/lagi`, WEDDING, "vendor", ITEM)).toBe(false);
  });
});
