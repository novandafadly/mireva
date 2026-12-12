import { NextResponse, type NextRequest } from "next/server";
import { ALBUM_BUCKET, albumUploadSchema } from "@/features/album/schema";
import { checkRateLimits, clientIpFromHeaders, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";
import { createServiceClient } from "@/lib/supabase/service";
import { verifyTurnstile } from "@/lib/turnstile";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BODY_BYTES = 8 * 1024;

const DB_ERRORS: Record<string, { status: number; error: string }> = {
  consent_required: { status: 400, error: "consent_required" },
  invalid_file: { status: 400, error: "invalid_file" },
  invalid_name: { status: 400, error: "invalid_payload" },
  album_unavailable: { status: 404, error: "album_unavailable" },
  album_not_enabled: { status: 403, error: "album_not_enabled" },
  album_quota_exceeded: { status: 409, error: "album_quota_exceeded" },
};

function fail(status: number, error: string, extra?: Record<string, string>) {
  return NextResponse.json({ ok: false, error }, { status, headers: { ...NO_STORE, ...extra } });
}

/**
 * Tamu meminta izin unggah foto album. Server memutuskan persetujuan UU PDP, entitlement
 * dan kuota (di database), lalu menerbitkan signed upload URL. Foto berstatus `pending`
 * sampai disetujui pemilik. Berkas tidak pernah melewati server aplikasi.
 */
export async function POST(request: NextRequest) {
  const text = await request.text().catch(() => "");
  if (text.length > MAX_BODY_BYTES) return fail(413, "payload_too_large");
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return fail(400, "invalid_json");
  }
  const parsed = albumUploadSchema.safeParse(raw);
  if (!parsed.success) {
    const consentIssue = parsed.error.issues.some((issue) => issue.path[0] === "consent");
    return fail(400, consentIssue ? "consent_required" : "invalid_payload");
  }
  const input = parsed.data;
  const slug = input.slug.toLowerCase();
  const ip = clientIpFromHeaders(request.headers);

  const limited = await checkRateLimits([
    {
      key: `pub:album:ip:${ip}`,
      limit: RATE_LIMIT_POLICIES.publicAlbumIp.limit,
      windowSeconds: RATE_LIMIT_POLICIES.publicAlbumIp.windowSeconds,
    },
    {
      key: `pub:album:slug:${slug}`,
      limit: RATE_LIMIT_POLICIES.publicAlbumSlug.limit,
      windowSeconds: RATE_LIMIT_POLICIES.publicAlbumSlug.windowSeconds,
    },
  ]);
  if (!limited.allowed) {
    return fail(429, "rate_limited", { "Retry-After": String(limited.retryAfterSeconds) });
  }

  if ((await verifyTurnstile(input.turnstileToken, ip)) === false) {
    return fail(403, "turnstile_failed");
  }

  const service = createServiceClient();
  const { data, error } = await service.rpc("rpc_reserve_album_photo", {
    p_slug: slug,
    p_uploader_name: input.uploaderName,
    p_mime_type: input.mimeType,
    p_size_bytes: input.size,
    p_consent: input.consent,
  });
  if (error) {
    const known = Object.entries(DB_ERRORS).find(([code]) => error.message.includes(code));
    return known ? fail(known[1].status, known[1].error) : fail(500, "reserve_failed");
  }

  const reservation = data as { photo_id: string; path: string };
  const signed = await service.storage.from(ALBUM_BUCKET).createSignedUploadUrl(reservation.path);
  if (signed.error || !signed.data) {
    // Lepas reservasi supaya kuota tidak tersita oleh unggahan yang tidak pernah terjadi.
    await service.from("album_photos").delete().eq("id", reservation.photo_id);
    return fail(502, "upload_unavailable");
  }

  return NextResponse.json(
    { ok: true, path: reservation.path, token: signed.data.token },
    { status: 200, headers: NO_STORE },
  );
}
