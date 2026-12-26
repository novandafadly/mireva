import "server-only";
import { createClient } from "@/lib/supabase/server";
import { summarizeAttendance, type SessionAttendance } from "./summary";
import { fetchAllResult } from "@/lib/supabase/paginate";

export type CheckinFeedItem = {
  id: string;
  guestId: string;
  guestName: string;
  guestCategory: "vip" | "family" | "regular";
  paxQuota: number;
  eventSessionId: string;
  sessionName: string;
  paxActual: number;
  method: "qr" | "manual" | "walk_in";
  checkedInAt: string;
  voidedAt: string | null;
};

export type EventDayGuestOption = {
  id: string;
  name: string;
  paxQuota: number;
  category: "vip" | "family" | "regular";
};

export type EventDayDashboardData = {
  totalInvitedGuests: number;
  rsvpAttendingPax: number;
  summary: {
    checkedInGuests: number;
    checkedInPax: number;
    overQuotaCount: number;
    perSession: SessionAttendance[];
  };
  sessions: { id: string; name: string }[];
  guests: EventDayGuestOption[];
  checkins: CheckinFeedItem[];
};

export type CrewAccessItem = {
  id: string;
  label: string;
  expiresAt: string;
  revokedAt: string | null;
  failedAttempts: number;
  lockedUntil: string | null;
  devices: {
    id: string;
    deviceName: string;
    lastSeenAt: string;
    revokedAt: string | null;
  }[];
};

export async function getEventDayDashboardData(weddingId: string): Promise<EventDayDashboardData> {
  const supabase = await createClient();
  const [sessionsRes, guestsRes, rsvpsRes, allCheckinsRes, checkinsRes] = await Promise.all([
    supabase
      .from("event_sessions")
      .select("id, name")
      .eq("wedding_id", weddingId)
      .order("sort_order", { ascending: true }),
    fetchAllResult((from, to) =>
      supabase
        .from("guests")
        .select("id, name, pax_quota, category")
        .eq("wedding_id", weddingId)
        .order("name_normalized", { ascending: true })
        .order("id")
        .range(from, to),
    ),
    fetchAllResult((from, to) =>
      supabase
        .from("rsvps")
        .select("guest_id, pax_count")
        .eq("wedding_id", weddingId)
        .eq("status", "attending")
        .order("id")
        .range(from, to),
    ),
    fetchAllResult((from, to) =>
      supabase
        .from("checkins")
        .select("guest_id, event_session_id, pax_actual")
        .eq("wedding_id", weddingId)
        .is("voided_at", null)
        .order("id")
        .range(from, to),
    ),
    supabase
      .from("checkins")
      .select("id, guest_id, event_session_id, pax_actual, method, checked_in_at, voided_at")
      .eq("wedding_id", weddingId)
      .order("received_at", { ascending: false })
      .limit(200),
  ]);

  const failed =
    sessionsRes.error ??
    guestsRes.error ??
    rsvpsRes.error ??
    allCheckinsRes.error ??
    checkinsRes.error;
  if (failed) throw new Error(`Gagal memuat data Hari-H: ${failed.message}`);

  const guestMap = new Map(
    (guestsRes.data ?? []).map((g) => [
      g.id as string,
      {
        name: g.name as string,
        paxQuota: Number(g.pax_quota),
        category: ((g.category as string) || "regular") as "vip" | "family" | "regular",
      },
    ]),
  );
  const sessionMap = new Map(
    (sessionsRes.data ?? []).map((s) => [s.id as string, s.name as string]),
  );

  // Gunakan nilai pax tertinggi per tamu agar tamu lintas sesi tidak dihitung ganda.
  const rsvpMaxByGuest = new Map<string, number>();
  for (const row of rsvpsRes.data ?? []) {
    const guestId = row.guest_id as string;
    const pax = Number(row.pax_count);
    rsvpMaxByGuest.set(guestId, Math.max(rsvpMaxByGuest.get(guestId) ?? 0, pax));
  }
  const rsvpAttendingPax = [...rsvpMaxByGuest.values()].reduce((sum, pax) => sum + pax, 0);

  const summary = summarizeAttendance(
    (allCheckinsRes.data ?? []).map((row) => ({
      guestId: row.guest_id as string,
      eventSessionId: row.event_session_id as string,
      paxActual: Number(row.pax_actual),
    })),
    new Map([...guestMap].map(([id, guest]) => [id, guest.paxQuota])),
    (sessionsRes.data ?? []).map((row) => ({ id: row.id as string, name: row.name as string })),
  );

  return {
    totalInvitedGuests: (guestsRes.data ?? []).length,
    rsvpAttendingPax,
    summary,
    sessions: (sessionsRes.data ?? []).map((s) => ({
      id: s.id as string,
      name: s.name as string,
    })),
    guests: (guestsRes.data ?? []).map((g) => ({
      id: g.id as string,
      name: g.name as string,
      paxQuota: Number(g.pax_quota),
      category: ((g.category as string) || "regular") as "vip" | "family" | "regular",
    })),
    checkins: (checkinsRes.data ?? []).map((row) => {
      const guest = guestMap.get(row.guest_id as string);
      return {
        id: row.id as string,
        guestId: row.guest_id as string,
        guestName: guest?.name ?? "Tamu",
        guestCategory: guest?.category ?? "regular",
        paxQuota: guest?.paxQuota ?? 1,
        eventSessionId: row.event_session_id as string,
        sessionName: sessionMap.get(row.event_session_id as string) ?? "",
        paxActual: Number(row.pax_actual),
        method: row.method as CheckinFeedItem["method"],
        checkedInAt: row.checked_in_at as string,
        voidedAt: (row.voided_at as string | null) ?? null,
      };
    }),
  };
}

export async function listCrewAccess(weddingId: string): Promise<CrewAccessItem[]> {
  const supabase = await createClient();
  const [accessRes, devicesRes] = await Promise.all([
    supabase
      .from("crew_access")
      .select("id, label, expires_at, revoked_at, failed_attempts, locked_until")
      .eq("wedding_id", weddingId)
      .order("created_at", { ascending: false }),
    supabase
      .from("crew_devices")
      .select("id, crew_access_id, device_name, last_seen_at, revoked_at")
      .eq("wedding_id", weddingId)
      .order("last_seen_at", { ascending: false }),
  ]);

  const failed = accessRes.error ?? devicesRes.error;
  if (failed) throw new Error(`Gagal memuat akses crew: ${failed.message}`);

  const devicesByAccess = new Map<string, CrewAccessItem["devices"]>();
  for (const row of devicesRes.data ?? []) {
    const accessId = row.crew_access_id as string;
    const item = {
      id: row.id as string,
      deviceName: row.device_name as string,
      lastSeenAt: row.last_seen_at as string,
      revokedAt: (row.revoked_at as string | null) ?? null,
    };
    const list = devicesByAccess.get(accessId);
    if (list) list.push(item);
    else devicesByAccess.set(accessId, [item]);
  }

  return (accessRes.data ?? []).map((row) => ({
    id: row.id as string,
    label: row.label as string,
    expiresAt: row.expires_at as string,
    revokedAt: (row.revoked_at as string | null) ?? null,
    failedAttempts: Number(row.failed_attempts),
    lockedUntil: (row.locked_until as string | null) ?? null,
    devices: devicesByAccess.get(row.id as string) ?? [],
  }));
}
