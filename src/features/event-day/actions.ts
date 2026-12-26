"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { requireUser } from "@/features/auth/session";
import {
  addDays,
  crewAccessExpiry,
  dateInZone,
  DEFAULT_TIMEZONE,
  isWeddingTimezone,
} from "@/lib/dates";
import { writeAuditLog } from "@/lib/audit";
import { createClient } from "@/lib/supabase/server";
import { generatePin, generateToken, hashPin, hashToken } from "@/lib/tokens";

export type EventDayActionState = {
  error?: "invalidInput" | "forbidden" | "alreadyCheckedIn" | "generic";
  created?: {
    label: string;
    token: string;
    pin: string;
  };
  saved?: boolean;
};

const idSchema = z.uuid();
const validIds = (...ids: string[]) => ids.every((id) => idSchema.safeParse(id).success);

function revalidateEventDay(weddingId: string) {
  revalidatePath(`/app/w/${weddingId}/hari-h`);
  revalidatePath(`/app/w/${weddingId}/hari-h/crew`);
}

export async function createCrewAccessLink(
  weddingId: string,
  _state: EventDayActionState,
  formData: FormData,
): Promise<EventDayActionState> {
  const user = await requireUser(`/app/w/${weddingId}/hari-h/crew`);
  const labelRaw = formData.get("label");
  const label = typeof labelRaw === "string" ? labelRaw.trim() : "";
  if (!validIds(weddingId) || label.length === 0 || label.length > 80) {
    return { error: "invalidInput" };
  }

  const supabase = await createClient();
  const [{ data: wedding }, { data: sessions }] = await Promise.all([
    supabase
      .from("weddings")
      .select("date_start, date_end, timezone")
      .eq("id", weddingId)
      .maybeSingle(),
    supabase.from("event_sessions").select("starts_at, ends_at").eq("wedding_id", weddingId),
  ]);
  if (!wedding) return { error: "forbidden" };

  const rawTz = (wedding.timezone as string) ?? DEFAULT_TIMEZONE;
  const tz = isWeddingTimezone(rawTz) ? rawTz : DEFAULT_TIMEZONE;

  // DG-11: expires_at = akhir hari acara terakhir + 1 hari; fallback tanggal wedding + 1 hari (atau +7 hari jika belum diatur).
  const candidateDates: string[] = [];
  for (const s of sessions ?? []) {
    const dt = (s.ends_at as string | null) ?? (s.starts_at as string | null);
    if (dt) candidateDates.push(dateInZone(new Date(dt), tz));
  }
  const lastDate =
    candidateDates.sort().at(-1) ??
    (wedding.date_end as string | null) ??
    (wedding.date_start as string | null) ??
    addDays(dateInZone(new Date(), tz), 7);

  const expiresAt = crewAccessExpiry(lastDate, tz).toISOString();
  const rawToken = generateToken();
  const rawPin = generatePin();
  const [tokenHash, pinHash] = [hashToken(rawToken), await hashPin(rawPin)];

  const { data, error } = await supabase
    .from("crew_access")
    .insert({
      wedding_id: weddingId,
      label,
      token_hash: tokenHash,
      pin_hash: pinHash,
      expires_at: expiresAt,
    })
    .select("id");

  if (error) return { error: error.code === "42501" ? "forbidden" : "generic" };
  if (!data?.length) return { error: "forbidden" };

  after(async () => {
    await writeAuditLog({
      weddingId,
      actorType: "user",
      actorId: user.id,
      action: "crew_access.created",
      entityType: "crew_access",
      entityId: data[0]?.id as string | undefined,
      meta: { expiresAt },
    });
  });

  revalidateEventDay(weddingId);
  return { created: { label, token: rawToken, pin: rawPin } };
}

export async function revokeCrewAccess(
  weddingId: string,
  accessId: string,
  _state: EventDayActionState,
): Promise<EventDayActionState> {
  const user = await requireUser(`/app/w/${weddingId}/hari-h/crew`);
  if (!validIds(weddingId, accessId)) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("crew_access")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", accessId)
    .eq("wedding_id", weddingId)
    .select("id");

  if (error) return { error: error.code === "42501" ? "forbidden" : "generic" };
  if (!data?.length) return { error: "forbidden" };

  after(async () => {
    await writeAuditLog({
      weddingId,
      actorType: "user",
      actorId: user.id,
      action: "crew_access.revoked",
      entityType: "crew_access",
      entityId: accessId,
    });
  });

  revalidateEventDay(weddingId);
  return { saved: true };
}

export async function revokeCrewDevice(
  weddingId: string,
  deviceId: string,
  _state: EventDayActionState,
): Promise<EventDayActionState> {
  const user = await requireUser(`/app/w/${weddingId}/hari-h/crew`);
  if (!validIds(weddingId, deviceId)) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("crew_devices")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", deviceId)
    .eq("wedding_id", weddingId)
    .select("id");

  if (error) return { error: error.code === "42501" ? "forbidden" : "generic" };
  if (!data?.length) return { error: "forbidden" };

  after(async () => {
    await writeAuditLog({
      weddingId,
      actorType: "user",
      actorId: user.id,
      action: "crew_device.revoked",
      entityType: "crew_device",
      entityId: deviceId,
    });
  });

  revalidateEventDay(weddingId);
  return { saved: true };
}

/** Membatalkan (void) check-in. Hanya owner yang diizinkan (dijaga RLS + trigger). */
export async function voidCheckin(
  weddingId: string,
  checkinId: string,
  _state: EventDayActionState,
): Promise<EventDayActionState> {
  const user = await requireUser(`/app/w/${weddingId}/hari-h`);
  if (!validIds(weddingId, checkinId)) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("checkins")
    .update({ voided_at: new Date().toISOString(), voided_by: user.id })
    .eq("id", checkinId)
    .eq("wedding_id", weddingId)
    .select("id");

  if (error) return { error: error.code === "42501" ? "forbidden" : "generic" };
  if (!data?.length) return { error: "forbidden" };

  revalidateEventDay(weddingId);
  return { saved: true };
}

/** Check-in manual langsung dari dasbor Hari-H (owner atau kolaborator berizin event_day:edit). */
export async function recordManualCheckin(
  weddingId: string,
  _state: EventDayActionState,
  formData: FormData,
): Promise<EventDayActionState> {
  const user = await requireUser(`/app/w/${weddingId}/hari-h`);
  const parsed = z
    .object({
      guestId: z.uuid(),
      eventSessionId: z.uuid(),
      paxActual: z.coerce.number().int().min(1).max(50),
    })
    .safeParse({
      guestId: formData.get("guestId"),
      eventSessionId: formData.get("eventSessionId"),
      paxActual: formData.get("paxActual"),
    });
  if (!validIds(weddingId) || !parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data: member } = await supabase
    .from("wedding_members")
    .select("id")
    .eq("wedding_id", weddingId)
    .eq("user_id", user.id)
    .maybeSingle();

  const { error } = await supabase.from("checkins").insert({
    wedding_id: weddingId,
    guest_id: parsed.data.guestId,
    event_session_id: parsed.data.eventSessionId,
    pax_actual: parsed.data.paxActual,
    method: "manual",
    checked_in_at: new Date().toISOString(),
    member_id: (member?.id as string | undefined) ?? null,
    client_op_id: crypto.randomUUID(),
  });

  if (error) {
    if (error.code === "23505") return { error: "alreadyCheckedIn" };
    if (error.code === "42501") return { error: "forbidden" };
    return { error: "generic" };
  }

  revalidateEventDay(weddingId);
  return { saved: true };
}
