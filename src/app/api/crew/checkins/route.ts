import { NextResponse, type NextRequest } from "next/server";
import { resolveCrewDevice } from "@/features/crew/auth";
import { parseCheckinBatch, permanentRpcError } from "@/features/crew/batch";
import type { CheckinSyncItemResult } from "@/features/crew/sync";
import { checkRateLimit, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";
import { createServiceClient } from "@/lib/supabase/service";

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function POST(request: NextRequest) {
  const lookup = await resolveCrewDevice(request.headers.get("authorization"));
  if (lookup.status === "unavailable") {
    return NextResponse.json(
      { error: "unavailable" },
      { status: 503, headers: { ...NO_STORE, "Retry-After": "5" } },
    );
  }
  if (lookup.status !== "ok") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }
  const device = lookup.device;

  // Rate limit berbasis device (bukan IP venue NAT).
  const limit = await checkRateLimit({
    key: `crew:checkins:device:${device.deviceId}`,
    limit: RATE_LIMIT_POLICIES.crewCheckinsDevice.limit,
    windowSeconds: RATE_LIMIT_POLICIES.crewCheckinsDevice.windowSeconds,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "rate_limited" },
      {
        status: 429,
        headers: { ...NO_STORE, "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400, headers: NO_STORE });
  }

  const parsed = parseCheckinBatch(body);
  if (!parsed) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400, headers: NO_STORE });
  }

  const supabase = createServiceClient();
  // Item yang tidak lolos skema dilaporkan per item (ditolak permanen) agar tidak memblokir sisanya.
  const results: CheckinSyncItemResult[] = parsed.invalid.map((item) => ({
    clientOpId: item.clientOpId,
    status: "rejected",
    reason: "invalid_op",
  }));

  for (const op of parsed.valid) {
    const { data, error } = await supabase.rpc("rpc_crew_check_in", {
      p_wedding_id: device.weddingId,
      p_crew_device_id: device.deviceId,
      p_event_session_id: op.eventSessionId,
      p_client_op_id: op.clientOpId,
      p_guest_id: op.guestId ?? null,
      p_pax_actual: op.paxActual,
      p_method: op.method,
      p_qr_token: op.qrToken ?? null,
      p_checked_in_at: op.checkedInAt ?? new Date().toISOString(),
      p_walk_in_name: op.walkInName ?? null,
      p_gift_kind: op.giftKind ?? null,
      p_gift_label: op.giftLabel ?? null,
      p_gift_description: null,
    });

    if (error || !data) {
      const permanent = permanentRpcError(error?.message);
      results.push(
        permanent
          ? { clientOpId: op.clientOpId, status: "rejected", reason: permanent }
          : { clientOpId: op.clientOpId, status: "error" },
      );
      continue;
    }

    const row = data as {
      status: "checked_in" | "idempotent" | "duplicate";
      checkin_id?: string;
      guest_id?: string;
      over_quota?: boolean;
      existing_checkin?: {
        checked_in_at: string;
        device_name: string;
        pax_actual: number;
      };
    };

    results.push({
      clientOpId: op.clientOpId,
      status: row.status,
      checkinId: row.checkin_id,
      guestId: row.guest_id,
      overQuota: row.over_quota,
      existingCheckin: row.existing_checkin
        ? {
            checkedInAt: row.existing_checkin.checked_in_at,
            deviceName: row.existing_checkin.device_name,
            paxActual: row.existing_checkin.pax_actual,
          }
        : undefined,
    });
  }

  return NextResponse.json({ ok: true, results }, { status: 200, headers: NO_STORE });
}
