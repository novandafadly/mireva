import { z } from "zod";

export const ALBUM_BUCKET = "wedding-files";
export const ALBUM_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type AlbumMime = (typeof ALBUM_MIME_TYPES)[number];
export const MAX_ALBUM_PHOTO_BYTES = 8 * 1024 * 1024;

export const ALBUM_STATUSES = ["pending", "approved", "rejected"] as const;
export type AlbumStatus = (typeof ALBUM_STATUSES)[number];

/** Isi permintaan unggah dari tamu. `consent` harus persis `true`; tidak ada nilai bawaan. */
export const albumUploadSchema = z.object({
  slug: z.string().trim().min(3).max(64),
  uploaderName: z.string().trim().max(60).default(""),
  mimeType: z.enum(ALBUM_MIME_TYPES),
  size: z.number().int().positive().max(MAX_ALBUM_PHOTO_BYTES),
  consent: z.literal(true),
  turnstileToken: z.string().max(2048).optional(),
});

export const thankYouInputSchema = z.object({
  recipientName: z.string().trim().min(1).max(120),
  message: z.string().trim().min(1).max(1000),
  guestId: z.uuid().optional(),
});

/** Tautan wa.me dengan pesan terisi. Nomor dinormalkan ke format internasional Indonesia. */
export function whatsappLink(phone: string | null, message: string): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith("8")) digits = `62${digits}`;
  if (digits.length < 9 || digits.length > 15) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
