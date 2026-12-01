import { z } from "zod";

/**
 * Lampiran (SPEC 4.1). Batas di sini hanya untuk pesan yang ramah: yang
 * mengikat adalah konfigurasi bucket di migrasi. Tes menjaga keduanya sama.
 */

export const ATTACHMENT_BUCKET = "wedding-files";
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

export const ATTACHMENT_ENTITY_TYPES = ["checklist_item", "vendor"] as const;
export type AttachmentEntityType = (typeof ATTACHMENT_ENTITY_TYPES)[number];
export const attachmentEntityTypeSchema = z.enum(ATTACHMENT_ENTITY_TYPES);

const ENTITY_MODULES: Record<AttachmentEntityType, "planning" | "vendors"> = {
  checklist_item: "planning",
  vendor: "vendors",
};

export function attachmentModuleFor(entityType: AttachmentEntityType): "planning" | "vendors" {
  return ENTITY_MODULES[entityType];
}

const EXTENSIONS = {
  "application/pdf": ["pdf"],
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "image/heic": ["heic"],
  "application/msword": ["doc"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ["docx"],
  "application/vnd.ms-excel": ["xls"],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ["xlsx"],
} as const;

export type AttachmentMimeType = keyof typeof EXTENSIONS;
export const ALLOWED_MIME_TYPES = Object.keys(EXTENSIONS) as AttachmentMimeType[];

/** Nilai atribut `accept` pada input file. */
export const ACCEPT_ATTRIBUTE = Object.values(EXTENSIONS)
  .flat()
  .map((extension) => `.${extension}`)
  .join(",");

const isAllowed = (value: string): value is AttachmentMimeType => Object.hasOwn(EXTENSIONS, value);

/**
 * Tipe yang dikirim ke Storage. Sebagian browser tidak mengenali HEIC atau
 * dokumen Office, jadi tipe kosong ditebak dari ekstensi. Null berarti ditolak.
 */
export function mimeTypeFor(fileName: string, browserType: string): AttachmentMimeType | null {
  if (browserType !== "" && browserType !== "application/octet-stream") {
    return isAllowed(browserType) ? browserType : null;
  }
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  return (
    ALLOWED_MIME_TYPES.find((type) =>
      (EXTENSIONS[type] as readonly string[]).includes(extension),
    ) ?? null
  );
}

/** Tolak karakter kontrol dan pemisah path untuk mencegah header/path injection saat download. */
const UNSAFE_FILENAME_CHARS = /[\u0000-\u001f\u007f/\\]/;

export const fileNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .refine((value) => !UNSAFE_FILENAME_CHARS.test(value), {
    message: "invalid_file_name",
  });

export const uploadRequestSchema = z.object({
  fileName: fileNameSchema,
  mimeType: z.enum(ALLOWED_MIME_TYPES as [AttachmentMimeType, ...AttachmentMimeType[]]),
  size: z.number().int().positive().max(MAX_ATTACHMENT_BYTES),
});

export type UploadRequest = z.infer<typeof uploadRequestSchema>;

/** Nama objek acak: nama file asli hanya disimpan sebagai metadata. */
export function attachmentPath(
  weddingId: string,
  entityType: AttachmentEntityType,
  entityId: string,
  fileId: string,
  mimeType: AttachmentMimeType,
): string {
  const moduleName = attachmentModuleFor(entityType);
  return `${weddingId}/${moduleName}/${entityId}/${fileId}.${EXTENSIONS[mimeType][0]}`;
}

export function isAttachmentPath(
  path: string,
  weddingId: string,
  entityType: AttachmentEntityType,
  entityId: string,
): boolean {
  const moduleName = attachmentModuleFor(entityType);
  const prefix = `${weddingId}/${moduleName}/${entityId}/`;
  return path.startsWith(prefix) && /^[0-9a-f-]{36}\.[a-z]{3,4}$/.test(path.slice(prefix.length));
}

export type Attachment = {
  id: string;
  entityId: string;
  fileName: string;
  sizeBytes: number;
};
