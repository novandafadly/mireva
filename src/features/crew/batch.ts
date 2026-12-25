import { z } from "zod";
import { isPlausibleQrToken } from "./sync";

export const checkinOpSchema = z.object({
  clientOpId: z.uuid(),
  eventSessionId: z.uuid(),
  method: z.enum(["qr", "manual", "walk_in"]),
  guestId: z.uuid().optional(),
  qrToken: z.string().trim().refine(isPlausibleQrToken).optional(),
  walkInName: z.string().trim().min(1).max(120).optional(),
  paxActual: z.number().int().min(1).max(50),
  checkedInAt: z.string().datetime().optional(),
  giftKind: z.enum(["envelope_cash", "envelope_digital", "gift_item"]).optional(),
  giftLabel: z.string().trim().max(120).optional(),
});

export const MAX_BATCH_ITEMS = 200;

export type ParsedCheckinBatch = {
  valid: z.infer<typeof checkinOpSchema>[];
  /** Item yang tidak lolos skema; hanya yang punya clientOpId sah yang bisa dilaporkan balik. */
  invalid: { clientOpId: string }[];
};

/**
 * Memvalidasi batch per item. Satu item buruk (mis. kode QR asing) tidak boleh menggagalkan
 * seluruh batch, karena antrean offline satu perangkat akan macet selamanya.
 * Mengembalikan null bila bentuk batch sendiri tidak sah.
 */
export function parseCheckinBatch(body: unknown): ParsedCheckinBatch | null {
  if (typeof body !== "object" || body === null) return null;
  const items = (body as { items?: unknown }).items;
  if (!Array.isArray(items) || items.length < 1 || items.length > MAX_BATCH_ITEMS) return null;

  const valid: ParsedCheckinBatch["valid"] = [];
  const invalid: ParsedCheckinBatch["invalid"] = [];
  const seen = new Set<string>();
  for (const raw of items) {
    const parsed = checkinOpSchema.safeParse(raw);
    if (parsed.success) {
      if (seen.has(parsed.data.clientOpId)) continue;
      seen.add(parsed.data.clientOpId);
      valid.push(parsed.data);
      continue;
    }
    const id = z.uuid().safeParse((raw as { clientOpId?: unknown } | null)?.clientOpId);
    if (id.success && !seen.has(id.data)) {
      seen.add(id.data);
      invalid.push({ clientOpId: id.data });
    }
  }
  return { valid, invalid };
}

/** Kode galat RPC yang tidak akan pernah berhasil bila dicoba lagi. */
const PERMANENT_RPC_ERRORS = [
  "guest_not_found",
  "invalid_session",
  "invalid_pax_actual",
  "invalid_method",
  "walk_in_name_required",
] as const;

export type PermanentRpcError = (typeof PERMANENT_RPC_ERRORS)[number];

export function permanentRpcError(message: string | undefined | null): PermanentRpcError | null {
  if (!message) return null;
  return PERMANENT_RPC_ERRORS.find((code) => message.includes(code)) ?? null;
}
