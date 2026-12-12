"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";
import { ALBUM_BUCKET, ALBUM_STATUSES, thankYouInputSchema } from "./schema";

export type AlbumError = "invalidInput" | "forbidden" | "generic";
export type AlbumActionState = { error?: AlbumError; ok?: boolean };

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
  const { data, error } = await supabase
    .from("album_photos")
    .update({ status: parsed.data })
    .eq("id", photoId)
    .eq("wedding_id", weddingId)
    .select("id, path");
  if (error) return { error: errorFor(error) };
  if (!data?.length) return { error: "forbidden" };
  // Foto ditolak dihapus dari Storage agar tidak menyimpan data tamu tanpa guna.
  if (parsed.data === "rejected") await supabase.storage.from(ALBUM_BUCKET).remove([data[0].path]);
  revalidatePath(albumPath(weddingId));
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

export async function markThankYouSent(weddingId: string, id: string): Promise<AlbumActionState> {
  await requireUser(thankYouPath(weddingId));
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(id).success) {
    return { error: "invalidInput" };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("thank_you_messages")
    .update({ sent_at: new Date().toISOString() })
    .eq("id", id)
    .eq("wedding_id", weddingId);
  if (error) return { error: errorFor(error) };
  revalidatePath(thankYouPath(weddingId));
  return { ok: true };
}

export async function deleteThankYou(weddingId: string, id: string): Promise<AlbumActionState> {
  await requireUser(thankYouPath(weddingId));
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(id).success) {
    return { error: "invalidInput" };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("thank_you_messages")
    .delete()
    .eq("id", id)
    .eq("wedding_id", weddingId);
  if (error) return { error: errorFor(error) };
  revalidatePath(thankYouPath(weddingId));
  return { ok: true };
}
