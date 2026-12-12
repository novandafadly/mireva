import { z } from "zod";
import { parseRupiah } from "@/lib/money";

export const SESERAHAN_BUCKET = "wedding-files";
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const PHOTO_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type PhotoMime = (typeof PHOTO_MIME_TYPES)[number];

export const ITEM_STATUSES = ["planned", "bought", "packed", "handed"] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];
export const PERSON_STATUSES = ["pending", "measured", "ready", "delivered"] as const;
export type PersonStatus = (typeof PERSON_STATUSES)[number];

const EXTENSION: Record<PhotoMime, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const amountSchema = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (value === "") return 0;
    const parsed = parseRupiah(value);
    if (parsed === null) {
      ctx.addIssue({ code: "custom", message: "invalid_amount" });
      return z.NEVER;
    }
    return parsed;
  });

export const itemInputSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    notes: z.string().trim().max(500).default(""),
    quantity: z.coerce.number().int().min(1).max(999),
    amount: amountSchema,
  })
  .transform(({ amount, ...rest }) => ({ ...rest, estimatedAmount: amount }));

export const personInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  role: z.string().trim().max(80).default(""),
  size: z.string().trim().max(20).default(""),
  color: z.string().trim().max(40).default(""),
});

export const photoMetaSchema = z.object({
  mimeType: z.enum(PHOTO_MIME_TYPES),
  size: z.number().int().positive().max(MAX_PHOTO_BYTES),
});

export function seserahanPhotoPath(weddingId: string, fileId: string, mime: PhotoMime): string {
  return `${weddingId}/seserahan/${fileId}.${EXTENSION[mime]}`;
}

export function isSeserahanPhotoPath(path: string, weddingId: string): boolean {
  const prefix = `${weddingId}/seserahan/`;
  return (
    path.startsWith(prefix) && /^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(path.slice(prefix.length))
  );
}
