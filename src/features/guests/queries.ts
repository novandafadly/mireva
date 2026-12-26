import "server-only";
import { DEFAULT_TIMEZONE, isWeddingTimezone, type WeddingTimezone } from "@/lib/dates";
import { normalizeGuestName, type GuestSide } from "@/lib/guests/normalize";
import { createClient } from "@/lib/supabase/server";
import type { EventSessionKind, GuestCategory } from "./schema";
import { fetchAllResult } from "@/lib/supabase/paginate";

export type GuestGroup = {
  id: string;
  name: string;
};

export type EventSessionDetail = {
  id: string;
  kind: EventSessionKind;
  name: string;
  startsAt: string | null;
  endsAt: string | null;
  venueName: string;
  venueAddress: string;
  mapsUrl: string;
  sortOrder: number;
};

export type GuestRow = {
  id: string;
  name: string;
  nameNormalized: string;
  phone: string | null;
  phoneNormalized: string | null;
  groupId: string | null;
  category: GuestCategory;
  side: GuestSide;
  paxQuota: number;
  notes: string;
  inviteToken: string;
  qrToken: string;
  source: "manual" | "import" | "walk_in";
  status: string;
  sessionIds: string[];
};

export type GuestsPageData = {
  guests: GuestRow[];
  allGuestsForQuota: { side: GuestSide; paxQuota: number }[];
  groups: GuestGroup[];
  sessions: EventSessionDetail[];
  quotas: { groom: number | null; bride: number | null };
  timezone: WeddingTimezone;
};

export async function listEventSessions(weddingId: string): Promise<{
  sessions: EventSessionDetail[];
  timezone: WeddingTimezone;
} | null> {
  const supabase = await createClient();
  const [weddingRes, sessionsRes] = await Promise.all([
    supabase.from("weddings").select("timezone").eq("id", weddingId).maybeSingle(),
    supabase
      .from("event_sessions")
      .select("id, kind, name, starts_at, ends_at, venue_name, venue_address, maps_url, sort_order")
      .eq("wedding_id", weddingId)
      .order("sort_order", { ascending: true })
      .order("starts_at", { ascending: true, nullsFirst: false }),
  ]);
  const failed = weddingRes.error ?? sessionsRes.error;
  if (failed) throw new Error(`Gagal memuat sesi acara: ${failed.message}`);
  if (!weddingRes.data) return null;

  const tz = weddingRes.data.timezone as string;
  return {
    timezone: isWeddingTimezone(tz) ? tz : DEFAULT_TIMEZONE,
    sessions: (sessionsRes.data ?? []).map((row) => ({
      id: row.id as string,
      kind: row.kind as EventSessionKind,
      name: row.name as string,
      startsAt: (row.starts_at as string | null) ?? null,
      endsAt: (row.ends_at as string | null) ?? null,
      venueName: row.venue_name as string,
      venueAddress: row.venue_address as string,
      mapsUrl: row.maps_url as string,
      sortOrder: Number(row.sort_order),
    })),
  };
}

export async function listGuestGroups(weddingId: string): Promise<GuestGroup[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("guest_groups")
    .select("id, name")
    .eq("wedding_id", weddingId)
    .order("name", { ascending: true });
  if (error) throw new Error(`Gagal memuat grup tamu: ${error.message}`);
  return (data ?? []).map((row) => ({
    id: row.id as string,
    name: row.name as string,
  }));
}

export async function getGuestsImportContext(weddingId: string): Promise<{
  existing: { nameNormalized: string; phoneNormalized: string | null }[];
  sessions: EventSessionDetail[];
}> {
  const supabase = await createClient();
  const [guestsRes, sessionsRes] = await Promise.all([
    fetchAllResult((from, to) =>
      supabase
        .from("guests")
        .select("name_normalized, phone_normalized")
        .eq("wedding_id", weddingId)
        .order("id")
        .range(from, to),
    ),
    supabase
      .from("event_sessions")
      .select("id, kind, name, starts_at, ends_at, venue_name, venue_address, maps_url, sort_order")
      .eq("wedding_id", weddingId)
      .order("sort_order", { ascending: true }),
  ]);
  const failed = guestsRes.error ?? sessionsRes.error;
  if (failed) throw new Error(`Gagal memuat data impor tamu: ${failed.message}`);

  return {
    existing: (guestsRes.data ?? []).map((row) => ({
      nameNormalized: row.name_normalized as string,
      phoneNormalized: (row.phone_normalized as string | null) ?? null,
    })),
    sessions: (sessionsRes.data ?? []).map((row) => ({
      id: row.id as string,
      kind: row.kind as EventSessionKind,
      name: row.name as string,
      startsAt: (row.starts_at as string | null) ?? null,
      endsAt: (row.ends_at as string | null) ?? null,
      venueName: row.venue_name as string,
      venueAddress: row.venue_address as string,
      mapsUrl: row.maps_url as string,
      sortOrder: Number(row.sort_order),
    })),
  };
}

export async function getGuestsPageData(
  weddingId: string,
  filters: { q?: string; side?: string; groupId?: string; category?: string } = {},
): Promise<GuestsPageData | null> {
  const supabase = await createClient();
  const searchNorm = filters.q ? normalizeGuestName(filters.q) : "";

  const buildGuestQuery = () => {
    let guestQuery = supabase
      .from("guests")
      .select(
        "id, name, name_normalized, phone, phone_normalized, group_id, category, side, pax_quota, notes, invite_token, qr_token, source",
      )
      .eq("wedding_id", weddingId)
      .order("name_normalized", { ascending: true });

    if (searchNorm !== "") {
      // Memanfaatkan indeks GIN pg_trgm pada name_normalized.
      guestQuery = guestQuery.ilike("name_normalized", `%${searchNorm}%`);
    }
    if (filters.side === "groom" || filters.side === "bride" || filters.side === "both") {
      guestQuery = guestQuery.eq("side", filters.side);
    }
    if (
      filters.category === "vip" ||
      filters.category === "family" ||
      filters.category === "regular"
    ) {
      guestQuery = guestQuery.eq("category", filters.category);
    }
    if (filters.groupId) {
      guestQuery = guestQuery.eq("group_id", filters.groupId);
    }
    return guestQuery;
  };

  const [weddingRes, guestsRes, allQuotaRes, groupsRes, sessionsRes, guestSessionsRes, statusRes] =
    await Promise.all([
      supabase
        .from("weddings")
        .select("guest_quota_groom, guest_quota_bride, timezone")
        .eq("id", weddingId)
        .maybeSingle(),
      fetchAllResult((from, to) => buildGuestQuery().order("id").range(from, to)),
      fetchAllResult((from, to) =>
        supabase
          .from("guests")
          .select("side, pax_quota")
          .eq("wedding_id", weddingId)
          .order("id")
          .range(from, to),
      ),
      supabase
        .from("guest_groups")
        .select("id, name")
        .eq("wedding_id", weddingId)
        .order("name", { ascending: true }),
      supabase
        .from("event_sessions")
        .select(
          "id, kind, name, starts_at, ends_at, venue_name, venue_address, maps_url, sort_order",
        )
        .eq("wedding_id", weddingId)
        .order("sort_order", { ascending: true }),
      fetchAllResult((from, to) =>
        supabase
          .from("guest_sessions")
          .select("guest_id, event_session_id")
          .eq("wedding_id", weddingId)
          .order("guest_id")
          .order("event_session_id")
          .range(from, to),
      ),
      fetchAllResult((from, to) =>
        supabase
          .from("guest_status")
          .select("guest_id, status")
          .eq("wedding_id", weddingId)
          .order("guest_id")
          .range(from, to),
      ),
    ]);

  const failed =
    weddingRes.error ??
    guestsRes.error ??
    allQuotaRes.error ??
    groupsRes.error ??
    sessionsRes.error ??
    guestSessionsRes.error ??
    statusRes.error;
  if (failed) throw new Error(`Gagal memuat daftar tamu: ${failed.message}`);
  if (!weddingRes.data) return null;

  const sessionsByGuest = new Map<string, string[]>();
  for (const row of guestSessionsRes.data ?? []) {
    const guestId = row.guest_id as string;
    const sessionId = row.event_session_id as string;
    const list = sessionsByGuest.get(guestId);
    if (list) list.push(sessionId);
    else sessionsByGuest.set(guestId, [sessionId]);
  }

  const statusByGuest = new Map<string, string>();
  for (const row of statusRes.data ?? []) {
    statusByGuest.set(row.guest_id as string, row.status as string);
  }

  const tz = weddingRes.data.timezone as string;
  return {
    guests: (guestsRes.data ?? []).map((row) => ({
      id: row.id as string,
      name: row.name as string,
      nameNormalized: row.name_normalized as string,
      phone: (row.phone as string | null) ?? null,
      phoneNormalized: (row.phone_normalized as string | null) ?? null,
      groupId: (row.group_id as string | null) ?? null,
      category: row.category as GuestCategory,
      side: row.side as GuestSide,
      paxQuota: Number(row.pax_quota),
      notes: row.notes as string,
      inviteToken: row.invite_token as string,
      qrToken: row.qr_token as string,
      source: row.source as GuestRow["source"],
      status: statusByGuest.get(row.id as string) ?? "not_sent",
      sessionIds: sessionsByGuest.get(row.id as string) ?? [],
    })),
    allGuestsForQuota: (allQuotaRes.data ?? []).map((row) => ({
      side: row.side as GuestSide,
      paxQuota: Number(row.pax_quota),
    })),
    groups: (groupsRes.data ?? []).map((row) => ({
      id: row.id as string,
      name: row.name as string,
    })),
    sessions: (sessionsRes.data ?? []).map((row) => ({
      id: row.id as string,
      kind: row.kind as EventSessionKind,
      name: row.name as string,
      startsAt: (row.starts_at as string | null) ?? null,
      endsAt: (row.ends_at as string | null) ?? null,
      venueName: row.venue_name as string,
      venueAddress: row.venue_address as string,
      mapsUrl: row.maps_url as string,
      sortOrder: Number(row.sort_order),
    })),
    quotas: {
      groom:
        weddingRes.data.guest_quota_groom == null
          ? null
          : Number(weddingRes.data.guest_quota_groom),
      bride:
        weddingRes.data.guest_quota_bride == null
          ? null
          : Number(weddingRes.data.guest_quota_bride),
    },
    timezone: isWeddingTimezone(tz) ? tz : DEFAULT_TIMEZONE,
  };
}
