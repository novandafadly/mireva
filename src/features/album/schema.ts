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

export type ThankYouFilter = "all" | "unsent" | "sent";
export type ThankYouImportSource = "attending" | "gifts" | "all";

/** Tautan wa.me dengan pesan terisi. Nomor dinormalkan ke format internasional Indonesia. */
export function whatsappLink(phone: string | null, message: string): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith("8")) digits = `62${digits}`;
  if (digits.length < 9 || digits.length > 15) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/** Tautan wa.me dengan fallback `wa.me/?text=...` bila tamu belum memiliki nomor HP. */
export function whatsappShareLink(phone: string | null, message: string): string {
  return whatsappLink(phone, message) ?? `https://wa.me/?text=${encodeURIComponent(message)}`;
}

/** Mengisi placeholder `{nama}` dan `{kado}` pada template ucapan terima kasih. */
export function interpolateThankYou(
  template: string,
  { name, gift }: { name: string; gift?: string | null },
): string {
  const safeName = name.trim() || "Tamu";
  const safeGift = gift?.trim() || "tanda kasih";
  return template.replaceAll("{nama}", safeName).replaceAll("{kado}", safeGift);
}

/** Menyaring daftar ucapan terima kasih berdasarkan status kirim dan pencarian nama/isi. */
export function filterThankYouMessages<
  T extends { recipientName: string; message: string; sentAt: string | null },
>(items: readonly T[], { filter, query }: { filter: ThankYouFilter; query: string }): T[] {
  const needle = query.trim().toLowerCase();
  return items.filter((item) => {
    if (filter === "unsent" && item.sentAt !== null) return false;
    if (filter === "sent" && item.sentAt === null) return false;
    if (!needle) return true;
    return (
      item.recipientName.toLowerCase().includes(needle) ||
      item.message.toLowerCase().includes(needle)
    );
  });
}

function summarizeGiftForEtiquette(gifts: { kind: string; label: string }[]): string {
  const itemLabels = gifts
    .filter((g) => g.kind === "gift_item" && g.label.trim().length > 0)
    .map((g) => g.label.trim());
  if (itemLabels.length > 0) return itemLabels.join(", ").slice(0, 120);
  return "tanda kasih";
}

/**
 * Menyusun kandidat impor massal ucapan terima kasih dari tamu hadir (RSVP/check-in)
 * dan pemberi kado/amplop, tanpa menduplikasi tamu yang sudah ada di daftar.
 */
export function buildThankYouImportCandidates({
  existingGuestIds,
  guestsById,
  attendingGuestIds,
  gifts,
  source,
  defaultTemplate,
  giftTemplate,
}: {
  existingGuestIds: Iterable<string>;
  guestsById: ReadonlyMap<string, string>;
  attendingGuestIds: Iterable<string>;
  gifts: readonly { guestId: string | null; kind: string; label: string }[];
  source: ThankYouImportSource;
  defaultTemplate: string;
  giftTemplate: string;
}): {
  rows: { guestId: string; recipientName: string; message: string }[];
  skipped: number;
} {
  const existing = new Set(existingGuestIds);
  const giftsByGuest = new Map<string, { kind: string; label: string }[]>();
  for (const gift of gifts) {
    if (!gift.guestId) continue;
    const list = giftsByGuest.get(gift.guestId) ?? [];
    list.push({ kind: gift.kind, label: gift.label });
    giftsByGuest.set(gift.guestId, list);
  }

  const candidateIds = new Set<string>();
  if (source === "attending" || source === "all") {
    for (const id of attendingGuestIds) candidateIds.add(id);
  }
  if (source === "gifts" || source === "all") {
    for (const id of giftsByGuest.keys()) candidateIds.add(id);
  }

  const rows: { guestId: string; recipientName: string; message: string }[] = [];
  let skipped = 0;

  for (const guestId of candidateIds) {
    if (existing.has(guestId)) {
      skipped += 1;
      continue;
    }
    const name = guestsById.get(guestId);
    if (!name) continue;
    const guestGifts = giftsByGuest.get(guestId) ?? [];
    const message =
      guestGifts.length > 0
        ? interpolateThankYou(giftTemplate, {
            name,
            gift: summarizeGiftForEtiquette(guestGifts),
          })
        : interpolateThankYou(defaultTemplate, { name });
    rows.push({
      guestId,
      recipientName: name.slice(0, 120),
      message: message.slice(0, 1000),
    });
  }

  return { rows, skipped };
}
