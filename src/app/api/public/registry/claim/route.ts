import { NextResponse, type NextRequest } from "next/server";
import { publicRegistryClaimSchema } from "@/features/registry/schema";
import { checkRateLimits, clientIpFromHeaders, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";
import { createServiceClient } from "@/lib/supabase/service";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Klaim kado/wishlist dari tamu. Platform TIDAK pernah memegang dana (D-022).
 * Jalur tanpa `inviteToken` dikenakan batas laju lebih ketat per IP + slug.
 */
export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_json" },
      { status: 400, headers: NO_STORE },
    );
  }

  const parsed = publicRegistryClaimSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "invalid_payload" },
      { status: 400, headers: NO_STORE },
    );
  }

  const input = parsed.data;
  const ip = clientIpFromHeaders(request.headers);
  const ipPolicy = input.inviteToken
    ? RATE_LIMIT_POLICIES.publicRegistryClaimIp
    : RATE_LIMIT_POLICIES.publicRegistryClaimAnonIp;

  const limitRes = await checkRateLimits([
    {
      key: `pub:reg:${input.inviteToken ? "tok" : "anon"}:ip:${ip}`,
      limit: ipPolicy.limit,
      windowSeconds: ipPolicy.windowSeconds,
    },
    {
      key: `pub:reg:slug:${input.slug}`,
      limit: RATE_LIMIT_POLICIES.publicRegistryClaimSlug.limit,
      windowSeconds: RATE_LIMIT_POLICIES.publicRegistryClaimSlug.windowSeconds,
    },
  ]);

  if (!limitRes.allowed) {
    return NextResponse.json(
      { ok: false, error: "rate_limited" },
      {
        status: 429,
        headers: { ...NO_STORE, "Retry-After": String(limitRes.retryAfterSeconds) },
      },
    );
  }

  const service = createServiceClient();
  const { data, error } = await service.rpc("rpc_claim_registry_item", {
    p_slug: input.slug,
    p_item_id: input.itemId,
    p_claimer_name: input.claimerName,
    p_amount: input.amount ?? undefined,
    p_invite_token: input.inviteToken ?? undefined,
    p_claimer_contact: input.claimerContact,
    p_note: input.note,
    p_is_anonymous: input.isAnonymous,
    p_ttl_hours: 168,
  });

  if (error) {
    const msg = error.message || "claim_failed";
    const status =
      msg.includes("item_already_claimed") || msg.includes("amount_exceeds_target")
        ? 409
        : msg.includes("not_found") || msg.includes("unavailable")
          ? 404
          : 400;
    return NextResponse.json({ ok: false, error: msg }, { status, headers: NO_STORE });
  }

  return NextResponse.json({ ok: true, claim: data }, { status: 200, headers: NO_STORE });
}
