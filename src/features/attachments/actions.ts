"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  ATTACHMENT_BUCKET,
  attachmentEntityTypeSchema,
  attachmentPath,
  fileNameSchema,
  isAttachmentPath,
  uploadRequestSchema,
  type AttachmentEntityType,
  type UploadRequest,
} from "./schema";
import { removeObjects } from "./storage";

export type AttachmentError = "invalidInput" | "forbidden" | "generic";
export type AttachmentActionState = { error?: AttachmentError };

const idSchema = z.uuid();
const validIds = (...ids: string[]) => ids.every((id) => idSchema.safeParse(id).success);

function entityTable(entityType: AttachmentEntityType): "checklist_items" | "vendors" {
  return entityType === "vendor" ? "vendors" : "checklist_items";
}

function entityReturnPath(
  weddingId: string,
  entityType: AttachmentEntityType,
  entityId?: string,
): string {
  if (entityType === "vendor") {
    return entityId ? `/app/w/${weddingId}/vendor/${entityId}` : `/app/w/${weddingId}/vendor`;
  }
  return `/app/w/${weddingId}/checklist`;
}

function revalidateEntity(
  weddingId: string,
  entityType: AttachmentEntityType,
  entityId: string,
): void {
  if (entityType === "vendor") {
    revalidatePath(`/app/w/${weddingId}/vendor`);
    revalidatePath(`/app/w/${weddingId}/vendor/${entityId}`);
  } else {
    revalidatePath(`/app/w/${weddingId}/checklist`);
  }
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
  entityType: AttachmentEntityType,
  entityId: string,
  request: UploadRequest,
): Promise<{ path: string; token: string } | { error: AttachmentError }> {
  const parsedType = attachmentEntityTypeSchema.safeParse(entityType);
  if (!parsedType.success) return { error: "invalidInput" };

  await requireUser(entityReturnPath(weddingId, parsedType.data, entityId));
  const parsed = uploadRequestSchema.safeParse(request);
  if (!validIds(weddingId, entityId) || !parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data: entity } = await supabase
    .from(entityTable(parsedType.data))
    .select("id")
    .eq("id", entityId)
    .eq("wedding_id", weddingId)
    .maybeSingle();
  if (!entity) return { error: "forbidden" };

  const path = attachmentPath(
    weddingId,
    parsedType.data,
    entityId,
    randomUUID(),
    parsed.data.mimeType,
  );
  const { data, error } = await supabase.storage
    .from(ATTACHMENT_BUCKET)
    .createSignedUploadUrl(path);
  if (error) return { error: storageErrorKey(error) };
  return { path, token: data.token };
}

/** Langkah 2: mencatat metadata setelah objek terunggah. */
export async function confirmUpload(
  weddingId: string,
  entityType: AttachmentEntityType,
  entityId: string,
  path: string,
  fileName: string,
): Promise<AttachmentActionState> {
  const parsedType = attachmentEntityTypeSchema.safeParse(entityType);
  if (!parsedType.success) return { error: "invalidInput" };

  await requireUser(entityReturnPath(weddingId, parsedType.data, entityId));
  const name = fileNameSchema.safeParse(fileName);
  if (
    !validIds(weddingId, entityId) ||
    !isAttachmentPath(path, weddingId, parsedType.data, entityId) ||
    !name.success
  ) {
    return { error: "invalidInput" };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("attachments").insert({
    wedding_id: weddingId,
    entity_type: parsedType.data,
    entity_id: entityId,
    path,
    file_name: name.data,
  });
  if (error) {
    // 23505: path ini sudah tercatat, objeknya milik catatan itu.
    if (error.code !== "23505") await removeObjects(supabase, [path]);
    return { error: error.code === "42501" ? "forbidden" : "generic" };
  }

  revalidateEntity(weddingId, parsedType.data, entityId);
  return {};
}

export async function deleteAttachment(
  weddingId: string,
  attachmentId: string,
  entityType: AttachmentEntityType,
  _state: AttachmentActionState,
): Promise<AttachmentActionState> {
  const parsedType = attachmentEntityTypeSchema.safeParse(entityType);
  if (!parsedType.success) return { error: "invalidInput" };

  await requireUser(entityReturnPath(weddingId, parsedType.data));
  if (!validIds(weddingId, attachmentId)) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("attachments")
    .delete()
    .eq("id", attachmentId)
    .eq("wedding_id", weddingId)
    .eq("entity_type", parsedType.data)
    .select("path, entity_id");
  if (error) return { error: error.code === "42501" ? "forbidden" : "generic" };
  if (!data?.length) return { error: "forbidden" };

  await removeObjects(
    supabase,
    data.map((row) => row.path as string),
  );
  for (const row of data) {
    revalidateEntity(weddingId, parsedType.data, row.entity_id as string);
  }
  return {};
}
