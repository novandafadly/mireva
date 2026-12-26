"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  ALBUM_BUCKET,
  ALBUM_STATUSES,
  buildThankYouImportCandidates,
  thankYouInputSchema,
  type ThankYouImportSource,
} from "./schema";
import { fetchAllResult } from "@/lib/supabase/paginate";

export type AlbumError = "invalidInput" | "forbidden" | "generic";
export type AlbumActionState = {
  error?: AlbumError;
  ok?: boolean;
  imported?: number;
  skipped?: number;
};

const idSchema = z.uuid();
const albumPath = (weddingId: string) => `/app/w/${weddingId}/album`;
const thankYouPath = (weddingId: string) => `/app/w/${weddingId}/terima-kasih`;

function errorFor(error: { code?: string }): AlbumError {
  if (error.code === "42501") return "forbidden";
  if (error.code === "23514" || error.code === "22023" || error.code === "23503") {
    return "invalidInput";
  }
  return "generic";
}

export async function moderatePhoto(
  weddingId: string,
  photoId: string,
  status: string,
): Promise<AlbumActionState> {
  await requireUser(albumPath(weddingId));
  const parsed = z.enum(ALBUM_STATUSES).safeParse(status);
  if (
    !idSchema.safeParse(weddingId).success ||
    !idSchema.safeParse(photoId).success ||
    !parsed.success
  ) {
    return { error: "invalidInput" };
  }
  const supabase = await createClient();
  let query = supabase
    .from("album_photos")
    .update({ status: parsed.data })
    .eq("id", photoId)
    .eq("wedding_id", weddingId);
  // Cegah re-approve foto yang sudah ditolak (berkas Storage-nya telah dihapus).
  if (parsed.data === "approved") query = query.neq("status", "rejected");
  const { data, error } = await query.select("id, path");
  if (error) return { error: errorFor(error) };
  if (!data?.length) return { error: "forbidden" };
  // Foto ditolak dihapus dari Storage agar tidak menyimpan data tamu tanpa guna.
  if (parsed.data === "rejected") await supabase.storage.from(ALBUM_BUCKET).remove([data[0].path]);
  revalidatePath(albumPath(weddingId));
  return { ok: true };
}

export async function moderatePhotosBatch(
  weddingId: string,
  photoIds: string[],
  status: "approved" | "rejected",
): Promise<AlbumActionState> {
  await requireUser(albumPath(weddingId));
  const parsed = z
    .object({
      weddingId: z.uuid(),
      photoIds: z.array(z.uuid()).min(1).max(100),
      status: z.enum(["approved", "rejected"]),
    })
    .safeParse({ weddingId, photoIds, status });
  if (!parsed.success) return { error: "invalidInput" };

  const uniqueIds = [...new Set(parsed.data.photoIds)];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("album_photos")
    .update({ status: parsed.data.status })
    .eq("wedding_id", parsed.data.weddingId)
    .eq("status", "pending")
    .in("id", uniqueIds)
    .select("id, path");
  if (error) return { error: errorFor(error) };
  if (!data?.length) return { error: "forbidden" };

  if (parsed.data.status === "rejected") {
    const paths = data.map((row) => row.path).filter((p): p is string => Boolean(p));
    if (paths.length > 0) await supabase.storage.from(ALBUM_BUCKET).remove(paths);
  }
  revalidatePath(albumPath(parsed.data.weddingId));
  return { ok: true };
}

export async function deletePhoto(weddingId: string, photoId: string): Promise<AlbumActionState> {
  await requireUser(albumPath(weddingId));
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(photoId).success) {
    return { error: "invalidInput" };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("album_photos")
    .delete()
    .eq("id", photoId)
    .eq("wedding_id", weddingId)
    .select("path");
  if (error) return { error: errorFor(error) };
  if (!data?.length) return { error: "forbidden" };
  await supabase.storage.from(ALBUM_BUCKET).remove([data[0].path]);
  revalidatePath(albumPath(weddingId));
  return { ok: true };
}

export async function createThankYou(
  weddingId: string,
  _state: AlbumActionState,
  formData: FormData,
): Promise<AlbumActionState> {
  await requireUser(thankYouPath(weddingId));
  const guestId = formData.get("guestId");
  const parsed = thankYouInputSchema.safeParse({
    recipientName: formData.get("recipientName"),
    message: formData.get("message"),
    guestId: typeof guestId === "string" && guestId ? guestId : undefined,
  });
  if (!idSchema.safeParse(weddingId).success || !parsed.success) return { error: "invalidInput" };
  const supabase = await createClient();
  const { error } = await supabase.from("thank_you_messages").insert({
    wedding_id: weddingId,
    recipient_name: parsed.data.recipientName,
    message: parsed.data.message,
    guest_id: parsed.data.guestId ?? null,
  });
  if (error) return { error: errorFor(error) };
  revalidatePath(thankYouPath(weddingId));
  return { ok: true };
}

export async function setThankYouSentStatus(
  weddingId: string,
  id: string,
  sent: boolean,
): Promise<AlbumActionState> {
  await requireUser(thankYouPath(weddingId));
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(id).success) {
    return { error: "invalidInput" };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("thank_you_messages")
    .update({ sent_at: sent ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: errorFor(error) };
  if (!data?.length) return { error: "forbidden" };
  revalidatePath(thankYouPath(weddingId));
  return { ok: true };
}

export async function markThankYouSent(weddingId: string, id: string): Promise<AlbumActionState> {
  return setThankYouSentStatus(weddingId, id, true);
}

/**
 * Impor massal penerima ucapan terima kasih dari tamu hadir (RSVP/check-in)
 * dan/atau pemberi amplop/kado. Memakai sesi RLS pengguna.
 */
export async function importThankYouRecipients(
  weddingId: string,
  source: ThankYouImportSource,
  defaultTemplate: string,
  giftTemplate: string,
): Promise<AlbumActionState> {
  await requireUser(thankYouPath(weddingId));
  const parsed = z
    .object({
      weddingId: z.uuid(),
      source: z.enum(["attending", "gifts", "all"]),
      defaultTemplate: z.string().trim().min(1).max(800),
      giftTemplate: z.string().trim().min(1).max(800),
    })
    .safeParse({ weddingId, source, defaultTemplate, giftTemplate });
  if (!parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const [existingRes, guestsRes, rsvpsRes, checkinsRes, giftsRes] = await Promise.all([
    supabase
      .from("thank_you_messages")
      .select("guest_id")
      .eq("wedding_id", weddingId)
      .not("guest_id", "is", null),
    fetchAllResult((from, to) =>
      supabase
        .from("guests")
        .select("id, name")
        .eq("wedding_id", weddingId)
        .order("id")
        .range(from, to),
    ),
    fetchAllResult((from, to) =>
      supabase
        .from("rsvps")
        .select("guest_id")
        .eq("wedding_id", weddingId)
        .eq("status", "attending")
        .order("id")
        .range(from, to),
    ),
    fetchAllResult((from, to) =>
      supabase
        .from("checkins")
        .select("guest_id")
        .eq("wedding_id", weddingId)
        .is("voided_at", null)
        .not("guest_id", "is", null)
        .order("id")
        .range(from, to),
    ),
    fetchAllResult((from, to) =>
      supabase
        .from("gifts")
        .select("guest_id, kind, label")
        .eq("wedding_id", weddingId)
        .not("guest_id", "is", null)
        .order("id")
        .range(from, to),
    ),
  ]);

  const guestsById = new Map<string, string>(
    (guestsRes.data ?? []).map((row) => [row.id as string, row.name as string]),
  );
  const attendingGuestIds = new Set<string>();
  for (const row of rsvpsRes.data ?? []) {
    if (row.guest_id) attendingGuestIds.add(row.guest_id as string);
  }
  for (const row of checkinsRes.data ?? []) {
    if (row.guest_id) attendingGuestIds.add(row.guest_id as string);
  }

  const { rows, skipped } = buildThankYouImportCandidates({
    existingGuestIds: (existingRes.data ?? [])
      .map((r) => r.guest_id as string | null)
      .filter((id): id is string => Boolean(id)),
    guestsById,
    attendingGuestIds,
    gifts: (giftsRes.data ?? []).map((g) => ({
      guestId: g.guest_id as string | null,
      kind: g.kind as string,
      label: (g.label as string) ?? "",
    })),
    source: parsed.data.source,
    defaultTemplate: parsed.data.defaultTemplate,
    giftTemplate: parsed.data.giftTemplate,
  });

  if (rows.length === 0) {
    return { ok: true, imported: 0, skipped };
  }

  const { error } = await supabase.from("thank_you_messages").insert(
    rows.map((row) => ({
      wedding_id: weddingId,
      guest_id: row.guestId,
      recipient_name: row.recipientName,
      message: row.message,
    })),
  );
  if (error) return { error: errorFor(error) };

  revalidatePath(thankYouPath(weddingId));
  return { ok: true, imported: rows.length, skipped };
}

export async function deleteThankYou(weddingId: string, id: string): Promise<AlbumActionState> {
  await requireUser(thankYouPath(weddingId));
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(id).success) {
    return { error: "invalidInput" };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("thank_you_messages")
    .delete()
    .eq("id", id)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: errorFor(error) };
  if (!data?.length) return { error: "forbidden" };
  revalidatePath(thankYouPath(weddingId));
  return { ok: true };
}
