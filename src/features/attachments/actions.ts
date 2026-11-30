"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  ATTACHMENT_BUCKET,
  attachmentPath,
  fileNameSchema,
  isAttachmentPath,
  uploadRequestSchema,
  type UploadRequest,
} from "./schema";
import { removeObjects } from "./storage";

export type AttachmentError = "invalidInput" | "forbidden" | "generic";
export type AttachmentActionState = { error?: AttachmentError };

const idSchema = z.uuid();
const validIds = (...ids: string[]) => ids.every((id) => idSchema.safeParse(id).success);

function checklistPath(weddingId: string): string {
  return `/app/w/${weddingId}/checklist`;
}

/** Storage melaporkan penolakan RLS sebagai status 403 di dalam badan galat. */
function storageErrorKey(error: { message: string; statusCode?: string }): AttachmentError {
  if (error.statusCode === "403" || /row-level security/i.test(error.message)) return "forbidden";
  return "generic";
}

/**
 * Langkah 1: server membuat signed URL unggah dengan sesi pengguna, sehingga
 * kebijakan Storage menentukan boleh tidaknya. File lalu dikirim langsung dari
 * browser ke Storage, tanpa melewati server aplikasi.
 */
export async function prepareUpload(
  weddingId: string,
  itemId: string,
  request: UploadRequest,
): Promise<{ path: string; token: string } | { error: AttachmentError }> {
  await requireUser(checklistPath(weddingId));
  const parsed = uploadRequestSchema.safeParse(request);
  if (!validIds(weddingId, itemId) || !parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data: item } = await supabase
    .from("checklist_items")
    .select("id")
    .eq("id", itemId)
    .eq("wedding_id", weddingId)
    .maybeSingle();
  if (!item) return { error: "forbidden" };

  const path = attachmentPath(weddingId, itemId, randomUUID(), parsed.data.mimeType);
  const { data, error } = await supabase.storage
    .from(ATTACHMENT_BUCKET)
    .createSignedUploadUrl(path);
  if (error) return { error: storageErrorKey(error) };
  return { path, token: data.token };
}

/** Langkah 2: mencatat metadata setelah objek terunggah. */
export async function confirmUpload(
  weddingId: string,
  itemId: string,
  path: string,
  fileName: string,
): Promise<AttachmentActionState> {
  await requireUser(checklistPath(weddingId));
  const name = fileNameSchema.safeParse(fileName);
  if (!validIds(weddingId, itemId) || !isAttachmentPath(path, weddingId, itemId) || !name.success) {
    return { error: "invalidInput" };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("attachments").insert({
    wedding_id: weddingId,
    entity_type: "checklist_item",
    entity_id: itemId,
    path,
    file_name: name.data,
  });
  if (error) {
    // 23505: path ini sudah tercatat, objeknya milik catatan itu.
    if (error.code !== "23505") await removeObjects(supabase, [path]);
    return { error: error.code === "42501" ? "forbidden" : "generic" };
  }

  revalidatePath(checklistPath(weddingId));
  return {};
}

export async function deleteAttachment(
  weddingId: string,
  attachmentId: string,
  _state: AttachmentActionState,
): Promise<AttachmentActionState> {
  await requireUser(checklistPath(weddingId));
  if (!validIds(weddingId, attachmentId)) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("attachments")
    .delete()
    .eq("id", attachmentId)
    .eq("wedding_id", weddingId)
    .select("path");
  if (error) return { error: error.code === "42501" ? "forbidden" : "generic" };
  if (!data?.length) return { error: "forbidden" };

  await removeObjects(
    supabase,
    data.map((row) => row.path as string),
  );
  revalidatePath(checklistPath(weddingId));
  return {};
}
