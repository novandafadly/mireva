"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/session";
import { getDashboardWedding } from "@/features/dashboard/queries";
import { localInputToInstant } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { rundownItemSchema } from "./schema";

export type RundownActionState = { error?: "invalidInput" | "forbidden" | "generic" };

const idSchema = z.uuid();

function rundownPath(weddingId: string): string {
  return `/app/w/${weddingId}/rundown`;
}

function errorKey(error: { code?: string }): RundownActionState["error"] {
  if (error.code === "42501") return "forbidden";
  if (error.code === "23503" || error.code === "23514") return "invalidInput";
  return "generic";
}

/** Membaca formulir dan mengubah jam lokal menjadi instant di zona wedding. */
async function rowFromForm(weddingId: string, formData: FormData) {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  const parsed = rundownItemSchema.safeParse({
    title: text("title"),
    eventSessionId: text("eventSessionId"),
    startsAt: text("startsAt"),
    durationMin: text("durationMin"),
    picText: text("picText"),
    picMemberId: text("picMemberId"),
    location: text("location"),
    notes: text("notes"),
  });
  if (!idSchema.safeParse(weddingId).success || !parsed.success) return null;

  let startsAt: string | null = null;
  if (parsed.data.startsAt) {
    const wedding = await getDashboardWedding(weddingId);
    if (!wedding) return null;
    startsAt = localInputToInstant(parsed.data.startsAt, wedding.timezone);
    if (!startsAt) return null;
  }

  return {
    title: parsed.data.title,
    event_session_id: parsed.data.eventSessionId,
    starts_at: startsAt,
    duration_min: parsed.data.durationMin,
    pic_text: parsed.data.picText,
    pic_member_id: parsed.data.picMemberId,
    location: parsed.data.location,
    notes: parsed.data.notes,
  };
}

export async function addRundownItem(
  weddingId: string,
  _state: RundownActionState,
  formData: FormData,
): Promise<RundownActionState> {
  await requireUser(rundownPath(weddingId));
  const row = await rowFromForm(weddingId, formData);
  if (!row) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data: last } = await supabase
    .from("rundown_items")
    .select("sort_order")
    .eq("wedding_id", weddingId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await supabase.from("rundown_items").insert({
    ...row,
    wedding_id: weddingId,
    sort_order: ((last?.sort_order as number | undefined) ?? -1) + 1,
  });
  if (error) return { error: errorKey(error) };

  revalidatePath(rundownPath(weddingId));
  return {};
}

export async function updateRundownItem(
  weddingId: string,
  itemId: string,
  _state: RundownActionState,
  formData: FormData,
): Promise<RundownActionState> {
  await requireUser(rundownPath(weddingId));
  const row = await rowFromForm(weddingId, formData);
  if (!row || !idSchema.safeParse(itemId).success) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("rundown_items")
    .update(row)
    .eq("id", itemId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: errorKey(error) };
  if (!data?.length) return { error: "forbidden" };

  revalidatePath(rundownPath(weddingId));
  return {};
}

export async function deleteRundownItem(
  weddingId: string,
  itemId: string,
  _state: RundownActionState,
): Promise<RundownActionState> {
  await requireUser(rundownPath(weddingId));
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(itemId).success) {
    return { error: "invalidInput" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("rundown_items")
    .delete()
    .eq("id", itemId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: errorKey(error) };
  if (!data?.length) return { error: "forbidden" };

  revalidatePath(rundownPath(weddingId));
  return {};
}

/** Menukar urutan item rundown dengan item di atas/bawah dalam sesi yang sama. */
export async function moveRundownItem(
  weddingId: string,
  itemId: string,
  direction: "up" | "down",
): Promise<RundownActionState> {
  await requireUser(rundownPath(weddingId));
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(itemId).success) {
    return { error: "invalidInput" };
  }
  const supabase = await createClient();
  const { data: current } = await supabase
    .from("rundown_items")
    .select("id, event_session_id, sort_order")
    .eq("id", itemId)
    .eq("wedding_id", weddingId)
    .maybeSingle();
  if (!current) return { error: "forbidden" };

  let listQuery = supabase
    .from("rundown_items")
    .select("id, sort_order")
    .eq("wedding_id", weddingId)
    .order("sort_order", { ascending: true })
    .order("starts_at", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: true });
  listQuery = current.event_session_id
    ? listQuery.eq("event_session_id", current.event_session_id)
    : listQuery.is("event_session_id", null);

  const { data: siblings } = await listQuery;
  const rows = siblings ?? [];
  const idx = rows.findIndex((r) => r.id === itemId);
  const swapIdx = direction === "up" ? idx - 1 : idx + 1;
  if (idx < 0 || swapIdx < 0 || swapIdx >= rows.length) return {};

  const reordered = [...rows];
  [reordered[idx], reordered[swapIdx]] = [reordered[swapIdx]!, reordered[idx]!];

  const results = await Promise.all(
    reordered.map((row, order) =>
      supabase
        .from("rundown_items")
        .update({ sort_order: order })
        .eq("id", row.id)
        .eq("wedding_id", weddingId)
        .select("id"),
    ),
  );
  const err = results.find((r) => r.error)?.error;
  if (err) return { error: errorKey(err) };
  revalidatePath(rundownPath(weddingId));
  return {};
}

/** Menggeser seluruh jam mulai pada satu sesi secara berantai (±15 menit, batas ±180 menit). */
export async function shiftRundownTimes(
  weddingId: string,
  sessionId: string | null,
  deltaMinutes: number,
): Promise<RundownActionState> {
  await requireUser(rundownPath(weddingId));
  if (
    !idSchema.safeParse(weddingId).success ||
    (sessionId !== null && !idSchema.safeParse(sessionId).success) ||
    !Number.isInteger(deltaMinutes) ||
    deltaMinutes === 0 ||
    Math.abs(deltaMinutes) > 180
  ) {
    return { error: "invalidInput" };
  }

  const supabase = await createClient();
  let query = supabase
    .from("rundown_items")
    .select("id, starts_at")
    .eq("wedding_id", weddingId)
    .not("starts_at", "is", null);
  query = sessionId ? query.eq("event_session_id", sessionId) : query.is("event_session_id", null);

  const { data: items, error: readErr } = await query;
  if (readErr) return { error: errorKey(readErr) };
  const timed = items ?? [];
  if (timed.length === 0) return {};

  const results = await Promise.all(
    timed.map((item) => {
      const nextIso = new Date(
        new Date(item.starts_at as string).getTime() + deltaMinutes * 60_000,
      ).toISOString();
      return supabase
        .from("rundown_items")
        .update({ starts_at: nextIso })
        .eq("id", item.id)
        .eq("wedding_id", weddingId)
        .select("id");
    }),
  );
  const writeErr = results.find((r) => r.error)?.error;
  if (writeErr) return { error: errorKey(writeErr) };
  if (results.some((r) => !r.data?.length)) return { error: "forbidden" };

  revalidatePath(rundownPath(weddingId));
  return {};
}
