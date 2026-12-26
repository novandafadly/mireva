import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import {
  dateInZone,
  DEFAULT_TIMEZONE,
  formatClock,
  isWeddingTimezone,
  type WeddingTimezone,
} from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { resolveMapsUrl } from "./maps-link";
import type { TemplateKey } from "@/invitation/templates";
import {
  DEFAULT_WA_TEMPLATE,
  parseSections,
  slugifyWeddingName,
  visibleSections,
  type InvitationSection,
} from "./schema";
import { fetchAllResult } from "@/lib/supabase/paginate";

export type PublicEventSession = {
  id: string;
  kind: string;
  name: string;
  startsAt: string | null;
  endsAt: string | null;
  venueName: string;
  venueAddress: string;
  mapsUrl: string;
};

export type PublicGuestMessage = {
  id: string;
  displayName: string;
  message: string;
  createdAt: string;
};

/** Agregat RSVP untuk buku tamu; tidak memuat nama atau data per tamu. */
export type PublicRsvpStats = {
  attendingGuests: number;
  attendingPax: number;
  declinedGuests: number;
};

export type PublicInvitationData = {
  weddingId: string;
  slug: string;
  displayName: string;
  partnerAName: string;
  partnerBName: string;
  dateStart: string | null;
  timezone: WeddingTimezone;
  templateKey: TemplateKey;
  status: "draft" | "published";
  rsvpDeadline: string | null;
  sections: InvitationSection[];
  sessions: PublicEventSession[];
  messages: PublicGuestMessage[];
  rsvpStats: PublicRsvpStats | null;
  /** Tema dari moodboard; divalidasi oleh `applyThemeOverride`. */
  theme: unknown;
  /** Hanya diteruskan ke `hasWatermark()` di `src/lib/entitlements.ts`. */
  entitlements: { limits: unknown };
};

export type PublicGuestPersonalData = {
  guestId: string;
  name: string;
  paxQuota: number;
  inviteToken: string;
  qrToken: string | null;
  invitedSessionIds: string[];
  rsvps: { eventSessionId: string; status: "attending" | "declined"; paxCount: number }[];
};

export type OwnerInvitationData = {
  exists: boolean;
  theme: unknown;
  weddingId: string;
  displayName: string;
  partnerAName: string;
  partnerBName: string;
  dateStart: string | null;
  timezone: WeddingTimezone;
  slug: string;
  templateKey: TemplateKey;
  status: "draft" | "published";
  rsvpDeadline: string | null;
  waMessageTemplate: string;
  sections: InvitationSection[];
  sessions: PublicEventSession[];
  messages: (PublicGuestMessage & { isHidden: boolean })[];
  entitlements: { limits: unknown };
  /** Versi undangan tersimpan saat editor dibuka; null bila undangan belum pernah disimpan. */
  updatedAt: string | null;
  /** Jumlah tamu yang sudah ditandai dikirimi undangan (dipakai untuk peringatan ganti alamat). */
  sentGuestCount: number;
};

export type InvitationSendGuest = {
  id: string;
  name: string;
  phoneNormalized: string | null;
  inviteToken: string;
  sentAt: string | null;
  openedAt: string | null;
  status: string;
  groupId?: string | null;
  groupName?: string | null;
  paxQuota?: number;
  sessionIds?: string[];
  sessionSummary?: string;
  eventDateLabel?: string;
  venueLabel?: string;
};

/**
 * Konten publik undangan yang di-cache bersama (`'use cache: remote'`)
 * dengan tag `invitation:<slug>`. Tidak memuat data personal tamu.
 */
export async function getCachedPublicInvitation(
  slug: string,
): Promise<PublicInvitationData | null> {
  "use cache: remote";
  const normalizedSlug = slug.trim().toLowerCase();
  cacheTag(`invitation:${normalizedSlug}`);
  cacheLife("minutes");

  const supabase = createServiceClient();
  const { data: inv, error: invErr } = await supabase
    .from("invitations")
    .select(
      "wedding_id, slug, template_key, status, theme, sections, rsvp_deadline, weddings (id, display_name, partner_a_name, partner_b_name, date_start, timezone, status, limits)",
    )
    .eq("slug", normalizedSlug)
    .eq("status", "published")
    .maybeSingle();

  // Galat database dilempar, bukan dikembalikan sebagai null: hasil null ikut tersimpan di
  // cache dan membuat undangan yang ada tampil "tidak ditemukan" sampai cache kedaluwarsa.
  if (invErr) throw new Error("invitation_query_failed");
  if (!inv) return null;
  const wedding = Array.isArray(inv.weddings) ? inv.weddings[0] : inv.weddings;
  if (!wedding || wedding.status !== "active") return null;

  const weddingId = inv.wedding_id as string;
  const [sessionsRes, messagesRes, statsRes] = await Promise.all([
    supabase
      .from("event_sessions")
      .select("id, kind, name, starts_at, ends_at, venue_name, venue_address, maps_url")
      .eq("wedding_id", weddingId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("guest_messages")
      .select("id, display_name, message, created_at")
      .eq("wedding_id", weddingId)
      .eq("is_hidden", false)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.rpc("rpc_public_rsvp_stats", { p_slug: normalizedSlug }),
  ]);
  if (sessionsRes.error || messagesRes.error) throw new Error("invitation_query_failed");
  const statsRow = Array.isArray(statsRes.data) ? statsRes.data[0] : null;

  const rawTz = (wedding.timezone as string) ?? DEFAULT_TIMEZONE;
  const { limits } = wedding as { limits: unknown };

  return {
    weddingId,
    slug: String(inv.slug).toLowerCase(),
    displayName: wedding.display_name as string,
    partnerAName: wedding.partner_a_name as string,
    partnerBName: wedding.partner_b_name as string,
    dateStart: (wedding.date_start as string | null) ?? null,
    timezone: isWeddingTimezone(rawTz) ? rawTz : DEFAULT_TIMEZONE,
    templateKey: inv.template_key as TemplateKey,
    status: "published",
    theme: inv.theme,
    rsvpDeadline: (inv.rsvp_deadline as string | null) ?? null,
    // Blok tersembunyi (mis. rekening amplop) tidak boleh ikut ke halaman tamu.
    sections: visibleSections(
      parseSections(
        inv.sections,
        wedding.partner_a_name as string,
        wedding.partner_b_name as string,
      ),
    ),
    sessions: (sessionsRes.data ?? []).map((row) => ({
      id: row.id as string,
      kind: row.kind as string,
      name: row.name as string,
      startsAt: (row.starts_at as string | null) ?? null,
      endsAt: (row.ends_at as string | null) ?? null,
      venueName: row.venue_name as string,
      venueAddress: row.venue_address as string,
      mapsUrl: resolveMapsUrl(
        (row.maps_url as string) ?? "",
        (row.venue_name as string) ?? "",
        (row.venue_address as string) ?? "",
      ),
    })),
    messages: (messagesRes.data ?? []).map((row) => ({
      id: row.id as string,
      displayName: row.display_name as string,
      message: row.message as string,
      createdAt: row.created_at as string,
    })),
    rsvpStats: statsRow
      ? {
          attendingGuests: Number(statsRow.attending_guests),
          attendingPax: Number(statsRow.attending_pax),
          declinedGuests: Number(statsRow.declined_guests),
        }
      : null,
    entitlements: { limits },
  };
}

/**
 * Slot personal tamu: selalu dinamis (dipanggil di dalam `<Suspense>`),
 * tidak pernah masuk cache bersama.
 */
export async function getPublicGuestByToken(
  weddingId: string,
  inviteToken: string,
  rsvpDeadline?: string | null,
): Promise<(PublicGuestPersonalData & { deadlinePassed: boolean }) | null> {
  const token = inviteToken.trim();
  if (token.length < 22 || token.length > 64) return null;

  const supabase = createServiceClient();
  const { data: guest } = await supabase
    .from("guests")
    .select("id, name, pax_quota, invite_token, qr_token")
    .eq("wedding_id", weddingId)
    .eq("invite_token", token)
    .maybeSingle();
  if (!guest) return null;

  const guestId = guest.id as string;
  const [sessionsRes, rsvpsRes] = await Promise.all([
    supabase
      .from("guest_sessions")
      .select("event_session_id")
      .eq("wedding_id", weddingId)
      .eq("guest_id", guestId),
    supabase
      .from("rsvps")
      .select("event_session_id, status, pax_count")
      .eq("wedding_id", weddingId)
      .eq("guest_id", guestId),
  ]);

  const rsvps = (rsvpsRes.data ?? []).map((row) => ({
    eventSessionId: row.event_session_id as string,
    status: row.status as "attending" | "declined",
    paxCount: Number(row.pax_count),
  }));
  const attendingAny = rsvps.some((r) => r.status === "attending");
  const deadlinePassed = rsvpDeadline ? new Date(rsvpDeadline).getTime() < Date.now() : false;

  return {
    guestId,
    name: guest.name as string,
    paxQuota: Number(guest.pax_quota),
    inviteToken: guest.invite_token as string,
    // QR hanya dikirim bila tamu sudah konfirmasi hadir >= 1 sesi.
    qrToken: attendingAny ? (guest.qr_token as string) : null,
    invitedSessionIds: (sessionsRes.data ?? []).map((row) => row.event_session_id as string),
    rsvps,
    deadlinePassed,
  };
}

/** Data editor & pratinjau undangan untuk owner/kolaborator modul invitation (RLS). */
export async function getOwnerInvitationData(
  weddingId: string,
): Promise<OwnerInvitationData | null> {
  const supabase = await createClient();
  const [weddingRes, invRes, sessionsRes, messagesRes, sentRes] = await Promise.all([
    supabase
      .from("weddings")
      .select("id, display_name, partner_a_name, partner_b_name, date_start, timezone, limits")
      .eq("id", weddingId)
      .maybeSingle(),
    supabase
      .from("invitations")
      .select(
        "slug, template_key, status, theme, sections, rsvp_deadline, wa_message_template, updated_at",
      )
      .eq("wedding_id", weddingId)
      .maybeSingle(),
    supabase
      .from("event_sessions")
      .select("id, kind, name, starts_at, ends_at, venue_name, venue_address, maps_url")
      .eq("wedding_id", weddingId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("guest_messages")
      .select("id, display_name, message, is_hidden, created_at")
      .eq("wedding_id", weddingId)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("guests")
      .select("id", { count: "exact", head: true })
      .eq("wedding_id", weddingId)
      .not("sent_at", "is", null),
  ]);

  const failed =
    weddingRes.error ?? invRes.error ?? sessionsRes.error ?? messagesRes.error ?? sentRes.error;
  if (failed) throw new Error(`Gagal memuat data undangan: ${failed.message}`);
  if (!weddingRes.data) return null;

  const w = weddingRes.data;
  const inv = invRes.data;
  const rawTz = (w.timezone as string) ?? DEFAULT_TIMEZONE;
  const { limits } = w as { limits: unknown };

  return {
    exists: Boolean(inv),
    theme: inv?.theme ?? {},
    weddingId,
    displayName: w.display_name as string,
    partnerAName: w.partner_a_name as string,
    partnerBName: w.partner_b_name as string,
    dateStart: (w.date_start as string | null) ?? null,
    timezone: isWeddingTimezone(rawTz) ? rawTz : DEFAULT_TIMEZONE,
    slug: inv ? String(inv.slug).toLowerCase() : slugifyWeddingName(w.display_name as string),
    templateKey: (inv?.template_key as TemplateKey | undefined) ?? "kertas-klasik",
    status: (inv?.status as "draft" | "published" | undefined) ?? "draft",
    rsvpDeadline: (inv?.rsvp_deadline as string | null | undefined) ?? null,
    waMessageTemplate: (inv?.wa_message_template as string | undefined) || DEFAULT_WA_TEMPLATE,
    sections: parseSections(inv?.sections, w.partner_a_name as string, w.partner_b_name as string),
    sessions: (sessionsRes.data ?? []).map((row) => ({
      id: row.id as string,
      kind: row.kind as string,
      name: row.name as string,
      startsAt: (row.starts_at as string | null) ?? null,
      endsAt: (row.ends_at as string | null) ?? null,
      venueName: row.venue_name as string,
      venueAddress: row.venue_address as string,
      mapsUrl: row.maps_url as string,
    })),
    messages: (messagesRes.data ?? []).map((row) => ({
      id: row.id as string,
      displayName: row.display_name as string,
      message: row.message as string,
      isHidden: Boolean(row.is_hidden),
      createdAt: row.created_at as string,
    })),
    entitlements: { limits },
    updatedAt: (inv?.updated_at as string | null | undefined) ?? null,
    sentGuestCount: sentRes.count ?? 0,
  };
}

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agt",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

function formatCalendarShort(dateStr: string): string {
  const [year, month, day] = dateStr.split("-");
  const monthLabel = MONTHS_SHORT[Number(month) - 1] ?? month;
  return `${Number(day)} ${monthLabel} ${year}`;
}

function formatSessionDate(
  startsAt: string | null,
  fallbackDate: string | null,
  timezone: WeddingTimezone,
): string {
  if (startsAt) {
    const instant = new Date(startsAt);
    if (!Number.isNaN(instant.getTime())) {
      return `${formatCalendarShort(dateInZone(instant, timezone))} · ${formatClock(startsAt, timezone)}`;
    }
  }
  if (fallbackDate) return formatCalendarShort(fallbackDate);
  return "";
}

export async function getInvitationSendData(weddingId: string): Promise<{
  slug: string | null;
  status: "draft" | "published";
  waMessageTemplate: string;
  /** "Rina & Dimas", dipakai untuk variabel `{mempelai}` di pesan WhatsApp. */
  coupleName: string;
  groups: { id: string; name: string }[];
  sessions: { id: string; name: string }[];
  guests: InvitationSendGuest[];
}> {
  const supabase = await createClient();
  const [weddingRes, invRes, guestsRes, statusRes, groupsRes, sessionsRes, guestSessionsRes] =
    await Promise.all([
      supabase
        .from("weddings")
        .select("date_start, timezone, partner_a_name, partner_b_name")
        .eq("id", weddingId)
        .maybeSingle(),
      supabase
        .from("invitations")
        .select("slug, status, wa_message_template")
        .eq("wedding_id", weddingId)
        .maybeSingle(),
      fetchAllResult((from, to) =>
        supabase
          .from("guests")
          .select(
            "id, name, phone_normalized, invite_token, sent_at, opened_at, group_id, pax_quota",
          )
          .eq("wedding_id", weddingId)
          .order("name_normalized", { ascending: true })
          .order("id")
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
      supabase.from("guest_groups").select("id, name").eq("wedding_id", weddingId).order("name"),
      supabase
        .from("event_sessions")
        .select("id, name, starts_at, venue_name, venue_address")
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
    ]);
  const failed =
    weddingRes.error ??
    invRes.error ??
    guestsRes.error ??
    statusRes.error ??
    groupsRes.error ??
    sessionsRes.error ??
    guestSessionsRes.error;
  if (failed) throw new Error(`Gagal memuat daftar kirim: ${failed.message}`);

  const rawTz = (weddingRes.data?.timezone as string | undefined) ?? DEFAULT_TIMEZONE;
  const timezone = isWeddingTimezone(rawTz) ? rawTz : DEFAULT_TIMEZONE;
  const weddingDate = (weddingRes.data?.date_start as string | null | undefined) ?? null;

  const statusMap = new Map(
    (statusRes.data ?? []).map((row) => [row.guest_id as string, row.status as string]),
  );
  const groups = (groupsRes.data ?? []).map((row) => ({
    id: row.id as string,
    name: row.name as string,
  }));
  const groupNameMap = new Map(groups.map((g) => [g.id, g.name]));

  const orderedSessions = (sessionsRes.data ?? []).map((row) => ({
    id: row.id as string,
    name: row.name as string,
    startsAt: (row.starts_at as string | null) ?? null,
    venueName: (row.venue_name as string) ?? "",
    venueAddress: (row.venue_address as string) ?? "",
  }));
  const sessionMap = new Map(orderedSessions.map((s) => [s.id, s]));

  const sessionsByGuest = new Map<string, string[]>();
  for (const link of guestSessionsRes.data ?? []) {
    const gid = link.guest_id as string;
    const sid = link.event_session_id as string;
    const list = sessionsByGuest.get(gid) ?? [];
    list.push(sid);
    sessionsByGuest.set(gid, list);
  }

  return {
    slug: invRes.data?.slug ? String(invRes.data.slug).toLowerCase() : null,
    status: (invRes.data?.status as "draft" | "published" | undefined) ?? "draft",
    waMessageTemplate:
      (invRes.data?.wa_message_template as string | undefined) || DEFAULT_WA_TEMPLATE,
    coupleName: [weddingRes.data?.partner_a_name, weddingRes.data?.partner_b_name]
      .map((value) => String(value ?? "").trim())
      .filter(Boolean)
      .join(" & "),
    groups,
    sessions: orderedSessions.map(({ id, name }) => ({ id, name })),
    guests: (guestsRes.data ?? []).map((row) => {
      const gid = row.id as string;
      const invitedIds = sessionsByGuest.get(gid) ?? [];
      const invitedSet = new Set(invitedIds);
      const guestSessions = orderedSessions.filter((s) => invitedSet.has(s.id));
      const fallbackSession = guestSessions[0] ?? orderedSessions[0] ?? null;
      const resolvedSessionIds = guestSessions.map((s) => s.id);
      const sessionSummary =
        guestSessions.length > 0
          ? guestSessions.map((s) => s.name).join(" & ")
          : orderedSessions.map((s) => s.name).join(" & ");
      const venueLabel = fallbackSession
        ? ([fallbackSession.venueName, fallbackSession.venueAddress]
            .map((v) => v.trim())
            .filter(Boolean)[0] ?? "")
        : "";
      const groupId = (row.group_id as string | null) ?? null;

      return {
        id: gid,
        name: row.name as string,
        phoneNormalized: (row.phone_normalized as string | null) ?? null,
        inviteToken: row.invite_token as string,
        sentAt: (row.sent_at as string | null) ?? null,
        openedAt: (row.opened_at as string | null) ?? null,
        status: statusMap.get(gid) ?? "not_sent",
        groupId,
        groupName: groupId ? (groupNameMap.get(groupId) ?? null) : null,
        paxQuota: Number(row.pax_quota ?? 1),
        sessionIds:
          resolvedSessionIds.length > 0
            ? resolvedSessionIds
            : invitedIds.filter((id) => sessionMap.has(id)),
        sessionSummary,
        eventDateLabel: formatSessionDate(fallbackSession?.startsAt ?? null, weddingDate, timezone),
        venueLabel,
      };
    }),
  };
}
