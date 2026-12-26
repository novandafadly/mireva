"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getInvitationTemplate } from "@/invitation/templates";
import { deriveTheme } from "./palette";
import {
  captionSchema,
  imageMetaSchema,
  isMoodboardPath,
  MOODBOARD_BUCKET,
  moodboardPath,
  paletteSchema,
  titleSchema,
  type MoodboardMime,
} from "./schema";

export type MoodboardError =
  "invalidInput" | "forbidden" | "needsInvitationEdit" | "noInvitation" | "generic";
export type MoodboardActionState = { error?: MoodboardError; ok?: boolean };

const idSchema = z.uuid();
const pagePath = (weddingId: string) => `/app/w/${weddingId}/moodboard`;

function errorFor(error: { code?: string; message?: string }): MoodboardError {
  if (error.message?.includes("invitation_edit_required")) return "needsInvitationEdit";
  if (error.message?.includes("invitation_not_found")) return "noInvitation";
  if (error.code === "42501") return "forbidden";
  if (error.code === "23514" || error.code === "22023") return "invalidInput";
  return "generic";
}

export async function createMoodboard(
  weddingId: string,
  _state: MoodboardActionState,
  formData: FormData,
): Promise<MoodboardActionState> {
  await requireUser(pagePath(weddingId));
  const title = titleSchema.safeParse(formData.get("title"));
  if (!idSchema.safeParse(weddingId).success || !title.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("moodboards")
    .insert({ wedding_id: weddingId, title: title.data });
  if (error) return { error: errorFor(error) };
  revalidatePath(pagePath(weddingId));
  return { ok: true };
}

export async function renameMoodboard(
  weddingId: string,
  boardId: string,
  title: string,
): Promise<MoodboardActionState> {
  await requireUser(pagePath(weddingId));
  const parsedTitle = titleSchema.safeParse(title);
  if (
    !idSchema.safeParse(weddingId).success ||
    !idSchema.safeParse(boardId).success ||
    !parsedTitle.success
  ) {
    return { error: "invalidInput" };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("moodboards")
    .update({ title: parsedTitle.data })
    .eq("id", boardId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: errorFor(error) };
  if (!data || data.length === 0) return { error: "forbidden" };
  revalidatePath(pagePath(weddingId));
  return { ok: true };
}

export async function deleteMoodboard(
  weddingId: string,
  boardId: string,
): Promise<MoodboardActionState> {
  await requireUser(pagePath(weddingId));
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(boardId).success) {
    return { error: "invalidInput" };
  }
  const supabase = await createClient();
  const { data: images } = await supabase
    .from("moodboard_images")
    .select("path")
    .eq("moodboard_id", boardId)
    .eq("wedding_id", weddingId);
  const { error } = await supabase
    .from("moodboards")
    .delete()
    .eq("id", boardId)
    .eq("wedding_id", weddingId);
  if (error) return { error: errorFor(error) };

  // Hapus objek setelah baris terhapus (RLS sudah mengizinkan). Sisa objek tidak berbahaya.
  const paths = (images ?? []).map((row) => row.path);
  if (paths.length > 0) await supabase.storage.from(MOODBOARD_BUCKET).remove(paths);
  revalidatePath(pagePath(weddingId));
  return { ok: true };
}

/** Langkah 1: signed URL unggah dengan sesi pengguna; kebijakan Storage yang memutuskan. */
export async function prepareImageUpload(
  weddingId: string,
  boardId: string,
  meta: { mimeType: MoodboardMime; size: number },
): Promise<{ path: string; token: string } | { error: MoodboardError }> {
  await requireUser(pagePath(weddingId));
  const parsed = imageMetaSchema.safeParse(meta);
  if (
    !idSchema.safeParse(weddingId).success ||
    !idSchema.safeParse(boardId).success ||
    !parsed.success
  ) {
    return { error: "invalidInput" };
  }
  const supabase = await createClient();
  const { data: board } = await supabase
    .from("moodboards")
    .select("id")
    .eq("id", boardId)
    .eq("wedding_id", weddingId)
    .maybeSingle();
  if (!board) return { error: "forbidden" };

  const path = moodboardPath(weddingId, boardId, randomUUID(), parsed.data.mimeType);
  const { data, error } = await supabase.storage.from(MOODBOARD_BUCKET).createSignedUploadUrl(path);
  if (error)
    return { error: /row-level security|403/i.test(error.message) ? "forbidden" : "generic" };
  return { path, token: data.token };
}

/** Langkah 2: catat gambar dan palet (dihitung di klien, divalidasi sebagai hex). */
export async function confirmImage(
  weddingId: string,
  boardId: string,
  path: string,
  palette: string[],
  caption = "",
): Promise<MoodboardActionState> {
  await requireUser(pagePath(weddingId));
  const colors = z.array(z.string()).max(6).pipe(z.array(paletteSchema.element)).safeParse(palette);
  const text = captionSchema.safeParse(caption);
  if (
    !idSchema.safeParse(weddingId).success ||
    !idSchema.safeParse(boardId).success ||
    !isMoodboardPath(path, weddingId, boardId) ||
    !colors.success ||
    !text.success
  ) {
    return { error: "invalidInput" };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("moodboard_images").insert({
    wedding_id: weddingId,
    moodboard_id: boardId,
    path,
    caption: text.data,
    palette: colors.data,
  });
  if (error) {
    await supabase.storage.from(MOODBOARD_BUCKET).remove([path]);
    return {
      error: error.message.includes("moodboard_image_limit") ? "invalidInput" : errorFor(error),
    };
  }
  revalidatePath(pagePath(weddingId));
  return { ok: true };
}

export async function updateImageCaption(
  weddingId: string,
  imageId: string,
  caption: string,
): Promise<MoodboardActionState> {
  await requireUser(pagePath(weddingId));
  const text = captionSchema.safeParse(caption);
  if (
    !idSchema.safeParse(weddingId).success ||
    !idSchema.safeParse(imageId).success ||
    !text.success
  ) {
    return { error: "invalidInput" };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("moodboard_images")
    .update({ caption: text.data })
    .eq("id", imageId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: errorFor(error) };
  if (!data || data.length === 0) return { error: "forbidden" };
  revalidatePath(pagePath(weddingId));
  return { ok: true };
}

export async function deleteImage(
  weddingId: string,
  imageId: string,
): Promise<MoodboardActionState> {
  await requireUser(pagePath(weddingId));
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(imageId).success) {
    return { error: "invalidInput" };
  }
  const supabase = await createClient();
  const { data: row } = await supabase
    .from("moodboard_images")
    .select("path")
    .eq("id", imageId)
    .eq("wedding_id", weddingId)
    .maybeSingle();
  const { error } = await supabase
    .from("moodboard_images")
    .delete()
    .eq("id", imageId)
    .eq("wedding_id", weddingId);
  if (error) return { error: errorFor(error) };
  if (row) await supabase.storage.from(MOODBOARD_BUCKET).remove([row.path]);
  revalidatePath(pagePath(weddingId));
  return { ok: true };
}

/**
 * Menerapkan palet terpilih ke tema undangan. Tema diturunkan di server dari
 * hex yang divalidasi (kontras dijamin), lalu RPC mewajibkan izin moodboard dan invitation.
 */
export async function applyPalette(
  weddingId: string,
  palette: string[],
): Promise<MoodboardActionState> {
  await requireUser(pagePath(weddingId));
  const colors = paletteSchema.safeParse(palette);
  if (!idSchema.safeParse(weddingId).success || !colors.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data: invitation } = await supabase
    .from("invitations")
    .select("slug, template_key")
    .eq("wedding_id", weddingId)
    .maybeSingle();
  // Tema diturunkan terhadap warna template yang sedang aktif (terang atau gelap).
  const template = getInvitationTemplate(String(invitation?.template_key ?? ""));
  const { error } = await supabase.rpc("rpc_apply_moodboard_theme", {
    p_wedding_id: weddingId,
    p_theme: deriveTheme(colors.data, template),
  });
  if (error) return { error: errorFor(error) };

  // Read-your-own-writes: segarkan cache /u/[slug] segera.
  if (invitation?.slug) updateTag(`invitation:${String(invitation.slug).toLowerCase()}`);
  revalidatePath(`/app/w/${weddingId}/undangan`);
  return { ok: true };
}
