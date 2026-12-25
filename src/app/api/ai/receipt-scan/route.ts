import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { canEdit } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { isAiAvailable } from "@/lib/ai/availability";
import {
  ALLOWED_RECEIPT_MIME_TYPES,
  currentWibMonth,
  getReceiptAiProvider,
  MAX_RECEIPT_IMAGE_BYTES,
  MAX_TOKENS_PER_SCAN,
} from "@/lib/ai/receipt";
import { limit } from "@/lib/entitlements";
import { checkRateLimit, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "private, no-store" };

const scanPayloadSchema = z.object({
  weddingId: z.uuid(),
  mimeType: z.string().optional(),
  imageBase64: z.string().max(7_000_000).optional(),
  textExcerpt: z.string().max(2_000).optional(),
});

/**
 * Endpoint AI Pemindai Struk (Phase 2.4 / F-16):
 * - WAJIB memakai sesi RLS user (`createClient()`), BUKAN `service_role`.
 * - WAJIB cek kuota `ai.monthly_tokens` (reset bulanan kalender WIB, DG-14).
 * - HANYA menyimpan usulan di `receipt_scans`; TIDAK PERNAH menulis ke `payments`
 *   sebelum konfirmasi eksplisit oleh pengguna (D-021).
 */
export async function POST(request: NextRequest) {
  if (!isAiAvailable()) {
    return NextResponse.json(
      { ok: false, error: "ai_unavailable" },
      { status: 503, headers: NO_STORE },
    );
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_json" },
      { status: 400, headers: NO_STORE },
    );
  }

  const parsed = scanPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "invalid_payload" },
      { status: 400, headers: NO_STORE },
    );
  }

  const input = parsed.data;
  if (!input.imageBase64 && !input.textExcerpt?.trim()) {
    return NextResponse.json(
      { ok: false, error: "receipt_input_required" },
      { status: 400, headers: NO_STORE },
    );
  }

  if (input.imageBase64) {
    if (!input.mimeType || !ALLOWED_RECEIPT_MIME_TYPES.has(input.mimeType)) {
      return NextResponse.json(
        { ok: false, error: "unsupported_image_type" },
        { status: 400, headers: NO_STORE },
      );
    }
    const approxBytes = Math.ceil((input.imageBase64.length * 3) / 4);
    if (approxBytes > MAX_RECEIPT_IMAGE_BYTES) {
      return NextResponse.json(
        { ok: false, error: "file_too_large" },
        { status: 413, headers: NO_STORE },
      );
    }
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }

  const rate = await checkRateLimit({
    key: `ai:receipt:user:${user.id}`,
    ...RATE_LIMIT_POLICIES.aiReceiptScanUser,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: "rate_limited" },
      {
        status: 429,
        headers: { ...NO_STORE, "Retry-After": String(rate.retryAfterSeconds) },
      },
    );
  }

  const context = await getWeddingContext(input.weddingId, user.id);
  if (!context || !canEdit(context, "budget") || context.status !== "active") {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403, headers: NO_STORE });
  }

  const monthWib = currentWibMonth();
  const [weddingRes, usageRes] = await Promise.all([
    supabase.from("weddings").select("id, limits").eq("id", input.weddingId).maybeSingle(),
    supabase
      .from("ai_usage")
      .select("tokens_used")
      .eq("wedding_id", input.weddingId)
      .eq("month_wib", monthWib),
  ]);

  if (!weddingRes.data) {
    return NextResponse.json({ ok: false, error: "not_found" }, { status: 404, headers: NO_STORE });
  }

  const { limits } = weddingRes.data;
  const monthlyQuota = limit({ limits }, "ai.monthly_tokens");
  if (monthlyQuota <= 0) {
    return NextResponse.json(
      { ok: false, error: "ai_not_included" },
      { status: 403, headers: NO_STORE },
    );
  }

  const usedSoFar = (usageRes.data ?? []).reduce((sum, row) => sum + row.tokens_used, 0);
  if (usedSoFar >= monthlyQuota) {
    return NextResponse.json(
      { ok: false, error: "ai_quota_exceeded", used: usedSoFar, quota: monthlyQuota },
      { status: 429, headers: NO_STORE },
    );
  }

  const provider = getReceiptAiProvider();
  let scanResult;
  try {
    scanResult = await provider.extractReceipt({
      mimeType: input.mimeType,
      imageBase64: input.imageBase64,
      textExcerpt: input.textExcerpt,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "ai_extraction_failed" },
      { status: 502, headers: NO_STORE },
    );
  }

  const isDemoMode = scanResult.provider === "fake";
  const chargedTokens = isDemoMode
    ? 0
    : Math.min(scanResult.inputTokens + scanResult.outputTokens, MAX_TOKENS_PER_SCAN);

  // Jangan potong kuota pada mode demo (penyedia palsu tanpa ANTHROPIC_API_KEY).
  if (!isDemoMode) {
    // Catat pemakaian token lewat sesi RLS user (trigger DB juga memvalidasi batas kuota).
    const { error: usageErr } = await supabase.from("ai_usage").insert({
      wedding_id: input.weddingId,
      user_id: user.id,
      month_wib: monthWib,
      feature: "receipt_scan",
      tokens_used: chargedTokens,
    });

    if (usageErr) {
      const isQuota = usageErr.message.includes("ai_quota_exceeded");
      return NextResponse.json(
        { ok: false, error: isQuota ? "ai_quota_exceeded" : "usage_record_failed" },
        { status: isQuota ? 429 : 500, headers: NO_STORE },
      );
    }
  }

  // Simpan HANYA sebagai usulan (`extracted`), tidak pernah menulis ke `payments` (D-021).
  const { data: scanRow, error: scanErr } = await supabase
    .from("receipt_scans")
    .insert({
      wedding_id: input.weddingId,
      uploaded_by: user.id,
      status: "extracted",
      provider: scanResult.provider,
      extracted_json: scanResult.proposal,
      input_tokens: isDemoMode ? 0 : scanResult.inputTokens,
      output_tokens: isDemoMode ? 0 : scanResult.outputTokens,
    })
    .select("id, status, extracted_json")
    .single();

  if (scanErr || !scanRow) {
    return NextResponse.json(
      { ok: false, error: "scan_save_failed" },
      { status: 500, headers: NO_STORE },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      demoMode: isDemoMode,
      scanId: scanRow.id,
      status: scanRow.status,
      proposal: scanResult.proposal,
      tokensUsed: chargedTokens,
      remainingTokens: Math.max(0, monthlyQuota - (usedSoFar + chargedTokens)),
    },
    { status: 200, headers: NO_STORE },
  );
}
