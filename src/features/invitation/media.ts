import { z } from "zod";

/** Bucket publik yang sudah memiliki kebijakan RLS di migrasi `20261201000500`. */
export const INVITATION_MEDIA_BUCKET = "invitation-media" as const;

/** Batas ukuran unggahan sesuai `file_size_limit` bucket (5 MB). */
export const INVITATION_MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export const INVITATION_IMAGE_SLOTS = [
  "cover",
  "partner-a",
  "partner-b",
  "gallery",
  "qris",
] as const;
export type InvitationImageSlot = (typeof INVITATION_IMAGE_SLOTS)[number];

/** Hanya gambar raster aman; SVG dan HTML selalu ditolak. */
export const INVITATION_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type InvitationImageMime = (typeof INVITATION_IMAGE_MIME_TYPES)[number];

export const INVITATION_IMAGE_EXTENSIONS: Record<InvitationImageMime, "jpg" | "png" | "webp"> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const invitationImageMetaSchema = z.object({
  slot: z.enum(INVITATION_IMAGE_SLOTS),
  mimeType: z.enum(INVITATION_IMAGE_MIME_TYPES),
  size: z.number().int().min(1).max(INVITATION_MAX_IMAGE_BYTES),
});

export type InvitationImageMeta = z.infer<typeof invitationImageMetaSchema>;

const UUID_PATTERN = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const SLOT_PATTERN = INVITATION_IMAGE_SLOTS.join("|");
const MEDIA_PATH_REGEX = new RegExp(
  `^(${UUID_PATTERN})/(${SLOT_PATTERN})/${UUID_PATTERN}\\.(jpg|png|webp)$`,
  "i",
);

/** Path selaras dengan `private.invitation_media_access(name, 'edit')` dan hapus permanen wedding. */
export function invitationMediaPath(
  weddingId: string,
  slot: InvitationImageSlot,
  fileId: string,
  mimeType: InvitationImageMime,
): string {
  return `${weddingId}/${slot}/${fileId}.${INVITATION_IMAGE_EXTENSIONS[mimeType]}`;
}

export function isInvitationMediaPath(path: string, weddingId: string): boolean {
  const match = MEDIA_PATH_REGEX.exec(path);
  return Boolean(match && match[1]?.toLowerCase() === weddingId.toLowerCase());
}

export type ImageCompressionProfile = {
  maxSide: number;
  preferredMime: InvitationImageMime;
  fallbackMime: InvitationImageMime;
  quality: number;
};

/**
 * QRIS tetap memakai PNG agar pola pencari QR tajam dan tidak buram akibat kompresi lossy.
 * Foto sampul, galeri, dan mempelai dikompresi ke WebP (jatuh ke JPEG di browser lama).
 */
export function pickImageCompressionProfile(slot: InvitationImageSlot): ImageCompressionProfile {
  if (slot === "qris") {
    return {
      maxSide: 1200,
      preferredMime: "image/png",
      fallbackMime: "image/jpeg",
      quality: 0.92,
    };
  }
  if (slot === "partner-a" || slot === "partner-b") {
    return {
      maxSide: 960,
      preferredMime: "image/webp",
      fallbackMime: "image/jpeg",
      quality: 0.85,
    };
  }
  return {
    maxSide: 1600,
    preferredMime: "image/webp",
    fallbackMime: "image/jpeg",
    quality: 0.84,
  };
}

export function isHeicFile(file: { name: string; type: string }): boolean {
  const type = file.type.toLowerCase();
  if (type === "image/heic" || type === "image/heif") return true;
  return /\.hei[cf]$/i.test(file.name);
}

/** Batas ukuran audio selaras `file_size_limit` bucket `invitation-media` (5 MB). */
export const INVITATION_MAX_AUDIO_BYTES = 5 * 1024 * 1024;
export const INVITATION_AUDIO_MIME_TYPES = ["audio/mpeg", "audio/mp4", "audio/ogg"] as const;
export type InvitationAudioMime = (typeof INVITATION_AUDIO_MIME_TYPES)[number];

export const INVITATION_AUDIO_EXTENSIONS: Record<InvitationAudioMime, "mp3" | "m4a" | "ogg"> = {
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/ogg": "ogg",
};

export const invitationAudioMetaSchema = z.object({
  mimeType: z.enum(INVITATION_AUDIO_MIME_TYPES),
  size: z.number().int().min(1).max(INVITATION_MAX_AUDIO_BYTES),
  rightsConfirmed: z.literal(true),
});

export type InvitationAudioMeta = z.infer<typeof invitationAudioMetaSchema>;

const AUDIO_PATH_REGEX = new RegExp(
  `^(${UUID_PATTERN})/audio/${UUID_PATTERN}\\.(mp3|m4a|ogg)$`,
  "i",
);

export function invitationAudioPath(
  weddingId: string,
  fileId: string,
  mimeType: InvitationAudioMime,
): string {
  return `${weddingId}/audio/${fileId}.${INVITATION_AUDIO_EXTENSIONS[mimeType]}`;
}

export function isInvitationAudioPath(path: string, weddingId: string): boolean {
  const match = AUDIO_PATH_REGEX.exec(path);
  return Boolean(match && match[1]?.toLowerCase() === weddingId.toLowerCase());
}

/** Normalisasi MIME audio browser (beberapa browser mengirim audio/mp3 atau audio/x-m4a). */
export function resolveAudioMime(file: { name: string; type: string }): InvitationAudioMime | null {
  const type = file.type.toLowerCase();
  if (type === "audio/mpeg" || type === "audio/mp3") return "audio/mpeg";
  if (type === "audio/mp4" || type === "audio/x-m4a" || type === "audio/m4a") return "audio/mp4";
  if (type === "audio/ogg" || type === "audio/oga") return "audio/ogg";
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".mp3")) return "audio/mpeg";
  if (lower.endsWith(".m4a")) return "audio/mp4";
  if (lower.endsWith(".ogg")) return "audio/ogg";
  return null;
}

/**
 * Storage mengirim `File` apa adanya sebagai FormData, jadi yang dicek bucket adalah `file.type`
 * dari browser. Bungkus ulang dengan MIME yang sudah dinormalisasi agar audio/x-m4a atau
 * audio/mp3 tidak ditolak `allowed_mime_types`.
 */
export function toAudioUploadFile(file: File, mimeType: InvitationAudioMime): File {
  return new File([file], file.name, { type: mimeType });
}

const PUBLIC_OBJECT_MARKER = `/storage/v1/object/public/${INVITATION_MEDIA_BUCKET}/`;

function pathFromPublicUrl(value: unknown, weddingId: string): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const idx = value.indexOf(PUBLIC_OBJECT_MARKER);
  if (idx === -1) return null;
  const rawPath = value.slice(idx + PUBLIC_OBJECT_MARKER.length).split(/[?#]/)[0] ?? "";
  let decoded = rawPath;
  try {
    decoded = decodeURIComponent(rawPath);
  } catch {
    return null;
  }
  return isInvitationMediaPath(decoded, weddingId) || isInvitationAudioPath(decoded, weddingId)
    ? decoded
    : null;
}

/**
 * Mengekstrak seluruh path objek `invitation-media` milik wedding tertentu dari daftar blok
 * undangan agar berkas (gambar maupun audio) yang sudah diganti/dihapus dapat dibersihkan aman.
 */
export function extractInvitationMediaPaths(sections: unknown, weddingId: string): string[] {
  if (!Array.isArray(sections)) return [];
  const found = new Set<string>();
  const add = (candidate: unknown) => {
    const path = pathFromPublicUrl(candidate, weddingId);
    if (path) found.add(path);
  };
  for (const section of sections) {
    if (!section || typeof section !== "object") continue;
    const data = (section as { data?: Record<string, unknown> }).data;
    if (!data || typeof data !== "object") continue;
    add(data.coverImageUrl);
    add(data.partnerAPhotoUrl);
    add(data.partnerBPhotoUrl);
    add(data.qrisImageUrl);
    add(data.customAudioUrl);
    if (Array.isArray(data.imageUrls)) {
      for (const url of data.imageUrls) add(url);
    }
  }
  return [...found];
}
