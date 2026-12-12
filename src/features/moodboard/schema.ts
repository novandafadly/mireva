import { z } from "zod";
import { hexSchema } from "./palette";

export const MOODBOARD_BUCKET = "wedding-files";
export const MAX_MOODBOARD_IMAGE_BYTES = 5 * 1024 * 1024;
export const MOODBOARD_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type MoodboardMime = (typeof MOODBOARD_MIME_TYPES)[number];

const EXTENSION: Record<MoodboardMime, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const imageMetaSchema = z.object({
  mimeType: z.enum(MOODBOARD_MIME_TYPES),
  size: z.number().int().positive().max(MAX_MOODBOARD_IMAGE_BYTES),
});

export const paletteSchema = z.array(hexSchema).min(1).max(6);
export const titleSchema = z.string().trim().min(1).max(80);
export const captionSchema = z.string().trim().max(200);

export function moodboardPath(
  weddingId: string,
  boardId: string,
  fileId: string,
  mime: MoodboardMime,
): string {
  return `${weddingId}/moodboard/${boardId}/${fileId}.${EXTENSION[mime]}`;
}

export function isMoodboardPath(path: string, weddingId: string, boardId: string): boolean {
  const prefix = `${weddingId}/moodboard/${boardId}/`;
  return (
    path.startsWith(prefix) && /^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(path.slice(prefix.length))
  );
}
