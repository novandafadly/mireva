import { z } from "zod";

/**
 * Lampiran (SPEC 4.1). Batas di sini hanya untuk pesan yang ramah: yang
 * mengikat adalah konfigurasi bucket di migrasi. Tes menjaga keduanya sama.
 */

export const ATTACHMENT_BUCKET = "wedding-files";
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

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

export const fileNameSchema = z.string().trim().min(1).max(200);

export const uploadRequestSchema = z.object({
  fileName: fileNameSchema,
  mimeType: z.enum(ALLOWED_MIME_TYPES as [AttachmentMimeType, ...AttachmentMimeType[]]),
  size: z.number().int().positive().max(MAX_ATTACHMENT_BYTES),
});

export type UploadRequest = z.infer<typeof uploadRequestSchema>;

/** Nama objek acak: nama file asli hanya disimpan sebagai metadata. */
export function attachmentPath(
  weddingId: string,
  itemId: string,
  fileId: string,
  mimeType: AttachmentMimeType,
): string {
  return `${weddingId}/planning/${itemId}/${fileId}.${EXTENSIONS[mimeType][0]}`;
}

export function isAttachmentPath(path: string, weddingId: string, itemId: string): boolean {
  const prefix = `${weddingId}/planning/${itemId}/`;
  return path.startsWith(prefix) && /^[0-9a-f-]{36}\.[a-z]{3,4}$/.test(path.slice(prefix.length));
}

export type Attachment = {
  id: string;
  entityId: string;
  fileName: string;
  sizeBytes: number;
};
