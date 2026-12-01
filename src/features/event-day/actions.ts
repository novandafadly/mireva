"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/session";
import {
  addDays,
  crewAccessExpiry,
  dateInZone,
  DEFAULT_TIMEZONE,
  isWeddingTimezone,
} from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { generatePin, generateToken, hashPin, hashToken } from "@/lib/tokens";

export type EventDayActionState = {
  error?: "invalidInput" | "forbidden" | "generic";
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
  await requireUser(`/app/w/${weddingId}/hari-h/crew`);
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

  revalidateEventDay(weddingId);
  return { created: { label, token: rawToken, pin: rawPin } };
}

export async function revokeCrewAccess(
  weddingId: string,
  accessId: string,
  _state: EventDayActionState,
): Promise<EventDayActionState> {
  await requireUser(`/app/w/${weddingId}/hari-h/crew`);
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

  revalidateEventDay(weddingId);
  return { saved: true };
}

export async function revokeCrewDevice(
  weddingId: string,
  deviceId: string,
  _state: EventDayActionState,
): Promise<EventDayActionState> {
  await requireUser(`/app/w/${weddingId}/hari-h/crew`);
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
