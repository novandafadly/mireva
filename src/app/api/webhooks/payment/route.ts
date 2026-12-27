import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { resolveAppEnv } from "@/lib/app-env";
import { serverEnv } from "@/lib/env";
import {
  buildMidtransEventKey,
  mapMidtransStatus,
  parseGrossAmount,
  verifyMidtransSignature,
  type OrderStatus,
} from "@/lib/payments/midtrans";
import { createServiceClient } from "@/lib/supabase/service";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BODY_BYTES = 64 * 1024;

type ParsedEvent = {
  provider: "midtrans" | "fake";
  eventKey: string;
  providerOrderId: string;
  grossAmount: number;
  target: OrderStatus;
};

function json(status: number, body: Record<string, unknown>) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a, "utf8");
  const y = Buffer.from(b, "utf8");
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Webhook pembayaran (D-005: salah satu dari tiga jalur `service_role`).
 * Urutan wajib: batas ukuran -> verifikasi tanda tangan -> baru sentuh database.
 * Idempotensi, anti-regresi status, dan pencocokan nominal dijamin
 * `rpc_apply_payment_event` dalam satu transaksi.
 */
export async function POST(request: NextRequest) {
  const env = serverEnv();
  const provider = env.PAYMENT_PROVIDER;
  const fakeAllowed = provider === "fake" && resolveAppEnv() !== "production";
  const midtransReady = provider === "midtrans" && Boolean(env.MIDTRANS_SERVER_KEY);
  if (!midtransReady && !fakeAllowed) {
    return json(503, { ok: false, error: "payment_not_configured" });
  }

  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) return json(413, { ok: false, error: "payload_too_large" });
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return json(413, { ok: false, error: "payload_too_large" });

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new Error();
    body = parsed as Record<string, unknown>;
  } catch {
    return json(400, { ok: false, error: "invalid_json" });
  }

  let event: ParsedEvent;
  if (midtransReady) {
    if (!verifyMidtransSignature(body, env.MIDTRANS_SERVER_KEY!)) {
      return json(401, { ok: false, error: "invalid_signature" });
    }
    const target = mapMidtransStatus(body);
    if (!target) return json(200, { ok: true, result: "ignored_status" });
    const grossAmount = parseGrossAmount(String(body.gross_amount ?? ""));
    if (grossAmount === null) return json(400, { ok: false, error: "invalid_amount" });
    event = {
      provider: "midtrans",
      eventKey: buildMidtransEventKey(body),
      providerOrderId: String(body.order_id ?? ""),
      grossAmount,
      target,
    };
  } else {
    // Provider palsu (lokal/staging): rahasia bersama menggantikan tanda tangan gateway.
    const secret = env.FAKE_PAYMENT_SECRET;
    const provided = request.headers.get("x-fake-payment-secret") ?? "";
    if (!secret || !safeEqual(provided, secret)) {
      return json(401, { ok: false, error: "invalid_signature" });
    }
    const target = mapMidtransStatus(body);
    const grossAmount = parseGrossAmount(String(body.gross_amount ?? ""));
    if (!target || grossAmount === null) return json(400, { ok: false, error: "invalid_event" });
    event = {
      provider: "fake",
      eventKey: buildMidtransEventKey(body),
      providerOrderId: String(body.order_id ?? ""),
      grossAmount,
      target,
    };
  }

  if (!event.providerOrderId || event.providerOrderId.length > 50) {
    return json(400, { ok: false, error: "invalid_order" });
  }

  const service = createServiceClient();
  const { data, error } = await service.rpc("rpc_apply_payment_event", {
    p_provider: event.provider,
    p_event_key: event.eventKey,
    p_provider_order_id: event.providerOrderId,
    p_gross_amount: event.grossAmount,
    p_target_status: event.target,
    // Hanya field non-sensitif yang disimpan sebagai jejak.
    p_payload: {
      transaction_status: body.transaction_status ?? null,
      status_code: body.status_code ?? null,
      transaction_id: body.transaction_id ?? null,
      payment_type: body.payment_type ?? null,
    },
  });
  if (error) {
    console.error("[payment-webhook] gagal menerapkan event:", error.message);
    // 500 membuat gateway mengirim ulang; event belum tercatat karena transaksi gagal.
    return json(500, { ok: false, error: "apply_failed" });
  }

  const result = typeof data === "string" ? data : "unknown";
  if (result === "applied") await refreshInvitationCache(service, event.providerOrderId);
  return json(200, { ok: true, result });
}

/** Watermark undangan di-cache per slug; segarkan setelah paket berubah. */
async function refreshInvitationCache(
  service: ReturnType<typeof createServiceClient>,
  providerOrderId: string,
) {
  try {
    const { data: order } = await service
      .from("orders")
      .select("wedding_id")
      .eq("provider_order_id", providerOrderId)
      .maybeSingle();
    if (!order?.wedding_id) return;
    const { data: invitation } = await service
      .from("invitations")
      .select("slug")
      .eq("wedding_id", order.wedding_id)
      .maybeSingle();
    if (invitation?.slug)
      revalidateTag(`invitation:${String(invitation.slug).toLowerCase()}`, "max");
  } catch (err) {
    console.error("[payment-webhook] gagal menyegarkan cache undangan:", err);
  }
}
