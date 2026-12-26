"use server";

import { refreshPublicInvitation } from "@/features/invitation/refresh";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { writeAuditLog } from "@/lib/audit";
import { z } from "zod";
import { requireUser } from "@/features/auth/session";
import { canEdit, canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { DEFAULT_TIMEZONE, isWeddingTimezone, localInputToInstant } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { generateToken } from "@/lib/tokens";
import { applyBulkSessions } from "./bulk-sessions";
import { countWeddingSessions, needsSessionChoice, planSessionChanges } from "./session-choice";
import {
  bulkSessionsSchema,
  eventSessionSchema,
  guestGroupSchema,
  guestSchema,
  importGuestsBatchSchema,
  type ImportGuestsBatch,
} from "./schema";

export type GuestActionState = {
  error?:
    "invalidInput" | "forbidden" | "duplicate" | "limitExceeded" | "sessionsRequired" | "generic";
  saved?: boolean;
  importedCount?: number;
};

const idSchema = z.uuid();
const validIds = (...ids: string[]) => ids.every((id) => idSchema.safeParse(id).success);

const text = (formData: FormData, key: string) => {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
};

const texts = (formData: FormData, key: string) =>
  formData.getAll(key).filter((value): value is string => typeof value === "string");

function guestsPath(weddingId: string): string {
  return `/app/w/${weddingId}/tamu`;
}

function groupsPath(weddingId: string): string {
  return `/app/w/${weddingId}/tamu/grup`;
}

function sessionsPath(weddingId: string): string {
  return `/app/w/${weddingId}/acara`;
}

function revalidateGuests(weddingId: string) {
  revalidatePath(guestsPath(weddingId));
  revalidatePath(groupsPath(weddingId));
  revalidatePath(`/app/w/${weddingId}/tamu/impor`);
  revalidatePath(`/app/w/${weddingId}/dasbor`);
}

async function revalidateSessions(weddingId: string) {
  await refreshPublicInvitation(weddingId);
  revalidatePath(sessionsPath(weddingId));
  revalidatePath(guestsPath(weddingId));
  revalidatePath(`/app/w/${weddingId}/rundown`);
  revalidatePath(`/app/w/${weddingId}/dasbor`);
}

function errorKey(error: {
  code?: string;
  message?: string;
}): NonNullable<GuestActionState["error"]> {
  if (error.message?.includes("limit_exceeded:")) return "limitExceeded";
  if (error.code === "42501") return "forbidden";
  if (error.code === "23505") return "duplicate";
  if (error.code === "23503" || error.code === "23514") return "invalidInput";
  return "generic";
}

// --- Tamu (CRUD & rotasi token) -------------------------------------------

export async function createGuest(
  weddingId: string,
  _state: GuestActionState,
  formData: FormData,
): Promise<GuestActionState> {
  await requireUser(guestsPath(weddingId));
  const parsed = guestSchema.safeParse({
    name: text(formData, "name"),
    phone: text(formData, "phone"),
    groupId: text(formData, "groupId"),
    category: text(formData, "category") || "regular",
    side: text(formData, "side") || "both",
    paxQuota: text(formData, "paxQuota") || "1",
    notes: text(formData, "notes"),
    sessionIds: texts(formData, "sessionIds"),
  });
  if (!validIds(weddingId) || !parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const sessionTotal = await countWeddingSessions(supabase.from.bind(supabase) as never, weddingId);
  if (sessionTotal === null) return { error: "generic" };
  if (needsSessionChoice(sessionTotal, parsed.data.sessionIds.length)) {
    return { error: "sessionsRequired" };
  }
  const { data, error } = await supabase
    .from("guests")
    .insert({
      wedding_id: weddingId,
      name: parsed.data.name,
      phone: parsed.data.phone,
      group_id: parsed.data.groupId,
      category: parsed.data.category,
      side: parsed.data.side,
      pax_quota: parsed.data.paxQuota,
      notes: parsed.data.notes,
      invite_token: generateToken(),
      qr_token: generateToken(),
      source: "manual",
    })
    .select("id");
  if (error) return { error: errorKey(error) };
  if (!data?.length) return { error: "forbidden" };

  const guestId = data[0].id as string;
  if (parsed.data.sessionIds.length > 0) {
    const { error: sessionErr } = await supabase.from("guest_sessions").insert(
      parsed.data.sessionIds.map((sessionId) => ({
        wedding_id: weddingId,
        guest_id: guestId,
        event_session_id: sessionId,
      })),
    );
    if (sessionErr) return { error: errorKey(sessionErr) };
  }

  revalidateGuests(weddingId);
  return { saved: true };
}

export async function updateGuest(
  weddingId: string,
  guestId: string,
  _state: GuestActionState,
  formData: FormData,
): Promise<GuestActionState> {
  await requireUser(guestsPath(weddingId));
  const parsed = guestSchema.safeParse({
    name: text(formData, "name"),
    phone: text(formData, "phone"),
    groupId: text(formData, "groupId"),
    category: text(formData, "category") || "regular",
    side: text(formData, "side") || "both",
    paxQuota: text(formData, "paxQuota") || "1",
    notes: text(formData, "notes"),
    sessionIds: texts(formData, "sessionIds"),
  });
  if (!validIds(weddingId, guestId) || !parsed.success) return { error: "invalidInput" };
  const loadedSessionIds = texts(formData, "loadedSessionIds").filter((id) => validIds(id));
  const changes = planSessionChanges(loadedSessionIds, parsed.data.sessionIds);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("guests")
    .update({
      name: parsed.data.name,
      phone: parsed.data.phone,
      group_id: parsed.data.groupId,
      category: parsed.data.category,
      side: parsed.data.side,
      pax_quota: parsed.data.paxQuota,
      notes: parsed.data.notes,
    })
    .eq("id", guestId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: errorKey(error) };
  if (!data?.length) return { error: "forbidden" };

  if (changes.add.length > 0) {
    const { error: sessionErr } = await supabase.from("guest_sessions").upsert(
      changes.add.map((sessionId) => ({
        wedding_id: weddingId,
        guest_id: guestId,
        event_session_id: sessionId,
      })),
      { onConflict: "guest_id,event_session_id", ignoreDuplicates: true },
    );
    if (sessionErr) return { error: errorKey(sessionErr) };
  }

  if (changes.remove.length > 0) {
    const { error: clearErr } = await supabase
      .from("guest_sessions")
      .delete()
      .eq("wedding_id", weddingId)
      .eq("guest_id", guestId)
      .in("event_session_id", changes.remove);
    if (clearErr) return { error: errorKey(clearErr) };
  }

  revalidateGuests(weddingId);
  return { saved: true };
}

/** `checkins` null: akses pengguna tidak boleh melihat check-in, jadi jumlahnya tidak diketahui. */
export type DeleteImpact = { rsvps: number; checkins: number | null; invited?: number };

/**
 * Check-in hanya terbaca oleh yang punya akses hari H, sedangkan hapus tamu atau sesi cukup
 * dengan izin ubah tamu. Tanpa akses hari H jumlahnya tidak dihitung (bukan dianggap 0).
 */
async function deleteScope(weddingId: string, userId: string) {
  const context = await getWeddingContext(weddingId, userId);
  return {
    canDelete: context ? canEdit(context, "guests") : false,
    canSeeCheckins: context ? canView(context, "event_day") : false,
  };
}

async function countRows(
  supabase: Awaited<ReturnType<typeof createClient>>,
  table: "rsvps" | "checkins" | "guest_sessions",
  weddingId: string,
  column: "guest_id" | "event_session_id",
  id: string,
): Promise<number | null> {
  const { count, error } = await supabase
    .from(table)
    .select("*", { count: "exact", head: true })
    .eq("wedding_id", weddingId)
    .eq(column, id);
  return error ? null : (count ?? 0);
}

/** Jumlah RSVP dan check-in yang ikut hilang bila tamu dihapus, untuk dikonfirmasi lebih dulu. */
export async function getGuestDeleteImpact(
  weddingId: string,
  guestId: string,
): Promise<{ impact?: DeleteImpact; error?: string }> {
  const user = await requireUser(guestsPath(weddingId));
  if (!validIds(weddingId, guestId)) return { error: "invalidInput" };
  const scope = await deleteScope(weddingId, user.id);
  if (!scope.canDelete) return { error: "forbidden" };
  const supabase = await createClient();
  const [rsvps, checkins] = await Promise.all([
    countRows(supabase, "rsvps", weddingId, "guest_id", guestId),
    scope.canSeeCheckins
      ? countRows(supabase, "checkins", weddingId, "guest_id", guestId)
      : Promise.resolve(null),
  ]);
  if (rsvps === null || (scope.canSeeCheckins && checkins === null)) return { error: "unknown" };
  return { impact: { rsvps, checkins } };
}

/** Jumlah RSVP, check-in, dan tamu terundang yang ikut hilang bila sesi dihapus. */
export async function getSessionDeleteImpact(
  weddingId: string,
  sessionId: string,
): Promise<{ impact?: DeleteImpact; error?: string }> {
  const user = await requireUser(sessionsPath(weddingId));
  if (!validIds(weddingId, sessionId)) return { error: "invalidInput" };
  const scope = await deleteScope(weddingId, user.id);
  if (!scope.canDelete) return { error: "forbidden" };
  const supabase = await createClient();
  const [rsvps, checkins, invited] = await Promise.all([
    countRows(supabase, "rsvps", weddingId, "event_session_id", sessionId),
    scope.canSeeCheckins
      ? countRows(supabase, "checkins", weddingId, "event_session_id", sessionId)
      : Promise.resolve(null),
    countRows(supabase, "guest_sessions", weddingId, "event_session_id", sessionId),
  ]);
  if (rsvps === null || invited === null || (scope.canSeeCheckins && checkins === null)) {
    return { error: "unknown" };
  }
  return { impact: { rsvps, checkins, invited } };
}

export async function deleteGuest(
  weddingId: string,
  guestId: string,
  _state: GuestActionState,
): Promise<GuestActionState> {
  const user = await requireUser(guestsPath(weddingId));
  if (!validIds(weddingId, guestId)) return { error: "invalidInput" };

  const supabase = await createClient();
  const scope = await deleteScope(weddingId, user.id);
  const [rsvps, checkins] = await Promise.all([
    countRows(supabase, "rsvps", weddingId, "guest_id", guestId),
    scope.canSeeCheckins
      ? countRows(supabase, "checkins", weddingId, "guest_id", guestId)
      : Promise.resolve(null),
  ]);
  const { data, error } = await supabase
    .from("guests")
    .delete()
    .eq("id", guestId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: errorKey(error) };
  if (!data?.length) return { error: "forbidden" };

  after(async () => {
    await writeAuditLog({
      weddingId,
      actorType: "user",
      actorId: user.id,
      action: "guest.deleted",
      entityType: "guest",
      entityId: guestId,
      meta: { rsvps: rsvps ?? null, checkins: checkins ?? null },
    });
  });

  revalidateGuests(weddingId);
  return { saved: true };
}

/** Rotasi invite_token & qr_token tamu (link undangan dan QR lama otomatis mati). */
export async function rotateGuestTokens(
  weddingId: string,
  guestId: string,
  _state: GuestActionState,
): Promise<GuestActionState> {
  await requireUser(guestsPath(weddingId));
  if (!validIds(weddingId, guestId)) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("guests")
    .update({
      invite_token: generateToken(),
      qr_token: generateToken(),
    })
    .eq("id", guestId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: errorKey(error) };
  if (!data?.length) return { error: "forbidden" };

  revalidateGuests(weddingId);
  return { saved: true };
}

// --- Impor batch atomik (CSV/Excel diparse di klien, D-017) ----------------

export async function importGuestsBatch(
  weddingId: string,
  payload: ImportGuestsBatch,
): Promise<GuestActionState> {
  await requireUser(`/app/w/${weddingId}/tamu/impor`);
  const parsed = importGuestsBatchSchema.safeParse(payload);
  if (!validIds(weddingId) || !parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();

  const sessionTotal = await countWeddingSessions(supabase.from.bind(supabase) as never, weddingId);
  if (sessionTotal === null) return { error: "generic" };
  if (needsSessionChoice(sessionTotal, parsed.data.sessionIds.length)) {
    return { error: "sessionsRequired" };
  }

  // Pastikan grup baru yang disebut di file tersedia (berdasarkan nama case-insensitive).
  const wantedGroupNames = new Map<string, string>();
  for (const row of parsed.data.rows) {
    const trimmed = row.groupName.trim();
    if (trimmed !== "") {
      const key = trimmed.toLowerCase();
      if (!wantedGroupNames.has(key)) wantedGroupNames.set(key, trimmed);
    }
  }

  const groupIdByLowerName = new Map<string, string>();
  if (wantedGroupNames.size > 0) {
    const { data: existingGroups, error: existingErr } = await supabase
      .from("guest_groups")
      .select("id, name")
      .eq("wedding_id", weddingId);
    if (existingErr) return { error: errorKey(existingErr) };

    for (const group of existingGroups ?? []) {
      groupIdByLowerName.set((group.name as string).trim().toLowerCase(), group.id as string);
    }

    const missing = [...wantedGroupNames.entries()]
      .filter(([lower]) => !groupIdByLowerName.has(lower))
      .map(([, name]) => ({ wedding_id: weddingId, name }));

    if (missing.length > 0) {
      const { data: createdGroups, error: createGroupErr } = await supabase
        .from("guest_groups")
        .insert(missing)
        .select("id, name");
      if (createGroupErr) return { error: errorKey(createGroupErr) };
      for (const group of createdGroups ?? []) {
        groupIdByLowerName.set((group.name as string).trim().toLowerCase(), group.id as string);
      }
    }
  }

  // Insert semua tamu dalam SATU pernyataan SQL atomik:
  // bila baris ke-N melewati `guests.max`, trigger Postgres membatalkan seluruh batch.
  const rowsToInsert = parsed.data.rows.map((row) => {
    const groupKey = row.groupName.trim().toLowerCase();
    return {
      wedding_id: weddingId,
      name: row.name,
      phone: row.phone,
      group_id: groupKey ? (groupIdByLowerName.get(groupKey) ?? null) : null,
      category: row.category,
      side: row.side,
      pax_quota: row.paxQuota,
      notes: row.notes,
      invite_token: generateToken(),
      qr_token: generateToken(),
      source: "import" as const,
    };
  });

  const { data: inserted, error: insertErr } = await supabase
    .from("guests")
    .insert(rowsToInsert)
    .select("id");
  if (insertErr) return { error: errorKey(insertErr) };
  if (!inserted?.length) return { error: "forbidden" };

  if (parsed.data.sessionIds.length > 0) {
    const sessionLinks = inserted.flatMap((guest) =>
      parsed.data.sessionIds.map((sessionId) => ({
        wedding_id: weddingId,
        guest_id: guest.id as string,
        event_session_id: sessionId,
      })),
    );
    const { error: linkErr } = await supabase.from("guest_sessions").insert(sessionLinks);
    if (linkErr) return { error: errorKey(linkErr) };
  }

  revalidateGuests(weddingId);
  return { saved: true, importedCount: inserted.length };
}

// --- Sesi massal ----------------------------------------------------------

/** Atur sesi yang diundang untuk sekumpulan tamu (hasil saringan Daftar tamu). */
export async function setSessionsForGuests(
  weddingId: string,
  payload: unknown,
): Promise<GuestActionState> {
  await requireUser(guestsPath(weddingId));
  const parsed = bulkSessionsSchema.safeParse(payload);
  if (!validIds(weddingId) || !parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const failure = await applyBulkSessions(
    supabase.from("guest_sessions") as never,
    weddingId,
    parsed.data.guestIds,
    parsed.data.sessionIds,
  );
  if (failure) return { error: errorKey(failure) };

  revalidateGuests(weddingId);
  return { saved: true };
}

// --- Grup tamu -------------------------------------------------------------

export async function createGuestGroup(
  weddingId: string,
  _state: GuestActionState,
  formData: FormData,
): Promise<GuestActionState> {
  await requireUser(groupsPath(weddingId));
  const parsed = guestGroupSchema.safeParse({ name: text(formData, "name") });
  if (!validIds(weddingId) || !parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("guest_groups")
    .insert({ wedding_id: weddingId, name: parsed.data.name })
    .select("id");
  if (error) return { error: errorKey(error) };
  if (!data?.length) return { error: "forbidden" };

  revalidateGuests(weddingId);
  return { saved: true };
}

export async function renameGuestGroup(
  weddingId: string,
  groupId: string,
  _state: GuestActionState,
  formData: FormData,
): Promise<GuestActionState> {
  await requireUser(groupsPath(weddingId));
  const parsed = guestGroupSchema.safeParse({ name: text(formData, "name") });
  if (!validIds(weddingId, groupId) || !parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("guest_groups")
    .update({ name: parsed.data.name })
    .eq("id", groupId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: errorKey(error) };
  if (!data?.length) return { error: "forbidden" };

  revalidateGuests(weddingId);
  return { saved: true };
}

export async function deleteGuestGroup(
  weddingId: string,
  groupId: string,
  _state: GuestActionState,
): Promise<GuestActionState> {
  await requireUser(groupsPath(weddingId));
  if (!validIds(weddingId, groupId)) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("guest_groups")
    .delete()
    .eq("id", groupId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: errorKey(error) };
  if (!data?.length) return { error: "forbidden" };

  revalidateGuests(weddingId);
  return { saved: true };
}

// --- Sesi acara (/acara) ---------------------------------------------------

export async function createEventSession(
  weddingId: string,
  _state: GuestActionState,
  formData: FormData,
): Promise<GuestActionState> {
  await requireUser(sessionsPath(weddingId));
  const parsed = eventSessionSchema.safeParse({
    kind: text(formData, "kind"),
    name: text(formData, "name"),
    startsAt: text(formData, "startsAt"),
    endsAt: text(formData, "endsAt"),
    venueName: text(formData, "venueName"),
    venueAddress: text(formData, "venueAddress"),
    mapsUrl: text(formData, "mapsUrl"),
  });
  if (!validIds(weddingId) || !parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const [{ data: wedding }, { data: last }] = await Promise.all([
    supabase.from("weddings").select("timezone").eq("id", weddingId).maybeSingle(),
    supabase
      .from("event_sessions")
      .select("sort_order")
      .eq("wedding_id", weddingId)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const rawTz = (wedding?.timezone as string | undefined) ?? DEFAULT_TIMEZONE;
  const tz = isWeddingTimezone(rawTz) ? rawTz : DEFAULT_TIMEZONE;

  const startsAt = parsed.data.startsAt ? localInputToInstant(parsed.data.startsAt, tz) : null;
  const endsAt = parsed.data.endsAt ? localInputToInstant(parsed.data.endsAt, tz) : null;
  if ((parsed.data.startsAt && !startsAt) || (parsed.data.endsAt && !endsAt)) {
    return { error: "invalidInput" };
  }

  const { data, error } = await supabase
    .from("event_sessions")
    .insert({
      wedding_id: weddingId,
      kind: parsed.data.kind,
      name: parsed.data.name,
      starts_at: startsAt,
      ends_at: endsAt,
      venue_name: parsed.data.venueName,
      venue_address: parsed.data.venueAddress,
      maps_url: parsed.data.mapsUrl,
      sort_order: ((last?.sort_order as number | undefined) ?? -1) + 1,
    })
    .select("id");
  if (error) return { error: errorKey(error) };
  if (!data?.length) return { error: "forbidden" };

  await revalidateSessions(weddingId);
  return { saved: true };
}

export async function updateEventSession(
  weddingId: string,
  sessionId: string,
  _state: GuestActionState,
  formData: FormData,
): Promise<GuestActionState> {
  await requireUser(sessionsPath(weddingId));
  const parsed = eventSessionSchema.safeParse({
    kind: text(formData, "kind"),
    name: text(formData, "name"),
    startsAt: text(formData, "startsAt"),
    endsAt: text(formData, "endsAt"),
    venueName: text(formData, "venueName"),
    venueAddress: text(formData, "venueAddress"),
    mapsUrl: text(formData, "mapsUrl"),
  });
  if (!validIds(weddingId, sessionId) || !parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data: wedding } = await supabase
    .from("weddings")
    .select("timezone")
    .eq("id", weddingId)
    .maybeSingle();
  const rawTz = (wedding?.timezone as string | undefined) ?? DEFAULT_TIMEZONE;
  const tz = isWeddingTimezone(rawTz) ? rawTz : DEFAULT_TIMEZONE;

  const startsAt = parsed.data.startsAt ? localInputToInstant(parsed.data.startsAt, tz) : null;
  const endsAt = parsed.data.endsAt ? localInputToInstant(parsed.data.endsAt, tz) : null;
  if ((parsed.data.startsAt && !startsAt) || (parsed.data.endsAt && !endsAt)) {
    return { error: "invalidInput" };
  }

  const { data, error } = await supabase
    .from("event_sessions")
    .update({
      kind: parsed.data.kind,
      name: parsed.data.name,
      starts_at: startsAt,
      ends_at: endsAt,
      venue_name: parsed.data.venueName,
      venue_address: parsed.data.venueAddress,
      maps_url: parsed.data.mapsUrl,
    })
    .eq("id", sessionId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: errorKey(error) };
  if (!data?.length) return { error: "forbidden" };

  await revalidateSessions(weddingId);
  return { saved: true };
}

export async function deleteEventSession(
  weddingId: string,
  sessionId: string,
  _state: GuestActionState,
): Promise<GuestActionState> {
  const user = await requireUser(sessionsPath(weddingId));
  if (!validIds(weddingId, sessionId)) return { error: "invalidInput" };

  const supabase = await createClient();
  const scope = await deleteScope(weddingId, user.id);
  const [rsvps, checkins, invited] = await Promise.all([
    countRows(supabase, "rsvps", weddingId, "event_session_id", sessionId),
    scope.canSeeCheckins
      ? countRows(supabase, "checkins", weddingId, "event_session_id", sessionId)
      : Promise.resolve(null),
    countRows(supabase, "guest_sessions", weddingId, "event_session_id", sessionId),
  ]);
  const { data, error } = await supabase
    .from("event_sessions")
    .delete()
    .eq("id", sessionId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: errorKey(error) };
  if (!data?.length) return { error: "forbidden" };

  after(async () => {
    await writeAuditLog({
      weddingId,
      actorType: "user",
      actorId: user.id,
      action: "event_session.deleted",
      entityType: "event_session",
      entityId: sessionId,
      meta: { rsvps: rsvps ?? null, checkins: checkins ?? null, invited: invited ?? null },
    });
  });

  await revalidateSessions(weddingId);
  return { saved: true };
}
