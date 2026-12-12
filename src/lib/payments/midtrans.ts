import { createHash, timingSafeEqual } from "node:crypto";

/** Status order yang dipahami database (`rpc_apply_payment_event`). */
export type OrderStatus = "pending" | "paid" | "failed" | "expired" | "cancelled" | "refunded";

export type MidtransNotification = Record<string, unknown>;

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/**
 * Verifikasi `signature_key` notifikasi Midtrans:
 * SHA512(order_id + status_code + gross_amount + ServerKey), dibandingkan konstan-waktu.
 */
export function verifyMidtransSignature(
  notification: MidtransNotification,
  serverKey: string,
): boolean {
  if (!serverKey) return false;
  const orderId = text(notification.order_id);
  const statusCode = text(notification.status_code);
  const gross = text(notification.gross_amount);
  const provided = text(notification.signature_key);
  if (!orderId || !statusCode || !gross || !provided) return false;

  const expected = createHash("sha512")
    .update(`${orderId}${statusCode}${gross}${serverKey}`)
    .digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided.toLowerCase(), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** "149000.00" -> 149000. Null bila bukan rupiah bulat non-negatif. */
export function parseGrossAmount(value: string): number | null {
  const match = /^(\d{1,15})(?:\.0{1,2})?$/.exec(value.trim());
  if (!match) return null;
  const amount = Number(match[1]);
  return Number.isSafeInteger(amount) ? amount : null;
}

export function mapMidtransStatus(notification: MidtransNotification): OrderStatus | null {
  switch (text(notification.transaction_status)) {
    case "settlement":
      return "paid";
    case "capture":
      return text(notification.fraud_status) === "accept" ? "paid" : "pending";
    case "pending":
      return "pending";
    case "expire":
      return "expired";
    case "cancel":
      return "cancelled";
    case "deny":
    case "failure":
      return "failed";
    case "refund":
      return "refunded";
    default:
      return null;
  }
}

/** Kunci idempotensi: notifikasi identik (replay) menghasilkan kunci yang sama. */
export function buildMidtransEventKey(notification: MidtransNotification): string {
  return [
    text(notification.order_id),
    text(notification.transaction_status),
    text(notification.status_code),
    text(notification.transaction_id),
    text(notification.fraud_status),
  ].join("|");
}
