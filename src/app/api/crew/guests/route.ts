import { NextResponse, type NextRequest } from "next/server";
import { resolveCrewDevice } from "@/features/crew/auth";
import { checkRateLimit, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";
import { createServiceClient } from "@/lib/supabase/service";

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET(request: NextRequest) {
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

  // Rate limit berbasis device (bukan IP venue NAT, Vol. 02 §4).
  const limit = await checkRateLimit({
    key: `crew:guests:device:${device.deviceId}`,
    limit: RATE_LIMIT_POLICIES.crewGuestsDevice.limit,
    windowSeconds: RATE_LIMIT_POLICIES.crewGuestsDevice.windowSeconds,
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

  const sinceParam = request.nextUrl.searchParams.get("since");
  const sinceDate = sinceParam && !Number.isNaN(Date.parse(sinceParam)) ? sinceParam : null;
  const serverTime = new Date().toISOString();

  const supabase = createServiceClient();

  let guestsQuery = supabase
    .from("guests")
    .select("id, name, name_normalized, category, side, pax_quota, notes, qr_token")
    .eq("wedding_id", device.weddingId)
    .order("name_normalized", { ascending: true });
  if (sinceDate) guestsQuery = guestsQuery.gte("updated_at", sinceDate);

  let checkinsQuery = supabase
    .from("checkins")
    .select("guest_id, event_session_id, pax_actual, checked_in_at, voided_at")
    .eq("wedding_id", device.weddingId)
    .is("voided_at", null);
  if (sinceDate) checkinsQuery = checkinsQuery.gte("received_at", sinceDate);

  let voidedQuery = supabase
    .from("checkins")
    .select("guest_id, event_session_id")
    .eq("wedding_id", device.weddingId)
    .not("voided_at", "is", null);
  if (sinceDate) voidedQuery = voidedQuery.gte("voided_at", sinceDate);

  let rsvpsQuery = supabase
    .from("rsvps")
    .select("guest_id, event_session_id, pax_count")
    .eq("wedding_id", device.weddingId)
    .eq("status", "attending");
  if (sinceDate) rsvpsQuery = rsvpsQuery.gte("updated_at", sinceDate);

  const [sessionsRes, guestsRes, guestSessionsRes, checkinsRes, voidedRes, rsvpsRes] =
    await Promise.all([
      supabase
        .from("event_sessions")
        .select("id, name, kind")
        .eq("wedding_id", device.weddingId)
        .order("sort_order", { ascending: true }),
      guestsQuery,
      supabase
        .from("guest_sessions")
        .select("guest_id, event_session_id")
        .eq("wedding_id", device.weddingId),
      checkinsQuery,
      voidedQuery,
      rsvpsQuery,
    ]);

  const failed =
    sessionsRes.error ??
    guestsRes.error ??
    guestSessionsRes.error ??
    checkinsRes.error ??
    voidedRes.error ??
    rsvpsRes.error;
  if (failed) {
    return NextResponse.json({ error: "server_error" }, { status: 500, headers: NO_STORE });
  }

  const sessionsByGuest = new Map<string, string[]>();
  for (const row of guestSessionsRes.data ?? []) {
    const guestId = row.guest_id as string;
    const list = sessionsByGuest.get(guestId);
    if (list) list.push(row.event_session_id as string);
    else sessionsByGuest.set(guestId, [row.event_session_id as string]);
  }

  const activeCheckins = (checkinsRes.data ?? []).map((row) => ({
    guestId: row.guest_id as string,
    eventSessionId: row.event_session_id as string,
  }));

  const voidedCheckins = (voidedRes.data ?? []).map((row) => ({
    guestId: row.guest_id as string,
    eventSessionId: row.event_session_id as string,
  }));

  const checkedInByGuest = new Map<string, string[]>();
  for (const c of activeCheckins) {
    const list = checkedInByGuest.get(c.guestId);
    if (list) list.push(c.eventSessionId);
    else checkedInByGuest.set(c.guestId, [c.eventSessionId]);
  }

  return NextResponse.json(
    {
      serverTime,
      sessions: (sessionsRes.data ?? []).map((row) => ({
        id: row.id as string,
        name: row.name as string,
        kind: row.kind as string,
      })),
      guests: (guestsRes.data ?? []).map((row) => ({
        id: row.id as string,
        name: row.name as string,
        nameNormalized: row.name_normalized as string,
        category: row.category as "vip" | "family" | "regular",
        side: row.side as "groom" | "bride" | "both",
        paxQuota: Number(row.pax_quota),
        notes: row.notes as string,
        qrToken: row.qr_token as string,
        sessionIds: sessionsByGuest.get(row.id as string) ?? [],
        checkedInSessionIds: checkedInByGuest.get(row.id as string) ?? [],
      })),
      activeCheckins,
      voidedCheckins,
      rsvps: (rsvpsRes.data ?? []).map((row) => ({
        guestId: row.guest_id as string,
        eventSessionId: row.event_session_id as string,
        pax: Number(row.pax_count),
      })),
      weddingId: device.weddingId,
    },
    { status: 200, headers: NO_STORE },
  );
}
