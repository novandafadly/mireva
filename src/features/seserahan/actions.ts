"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  ITEM_STATUSES,
  PERSON_STATUSES,
  SESERAHAN_BUCKET,
  isSeserahanPhotoPath,
  itemInputSchema,
  personInputSchema,
  photoMetaSchema,
  seserahanPhotoPath,
  type PhotoMime,
} from "./schema";

export type SeserahanError =
  "invalidInput" | "forbidden" | "needsBudgetEdit" | "limitReached" | "generic";
export type SeserahanActionState = { error?: SeserahanError; ok?: boolean };

const idSchema = z.uuid();
const itemsPath = (weddingId: string) => `/app/w/${weddingId}/seserahan`;
const peoplePath = (weddingId: string) => `/app/w/${weddingId}/seragam`;

function errorFor(error: { code?: string; message?: string }): SeserahanError {
  if (error.message?.includes("budget_edit_required")) return "needsBudgetEdit";
  if (error.message?.includes("_limit")) return "limitReached";
  if (error.code === "42501") return "forbidden";
  if (error.code === "23514" || error.code === "22023" || error.code === "23503") {
    return "invalidInput";
  }
  return "generic";
}

export async function createItem(
  weddingId: string,
  _state: SeserahanActionState,
  formData: FormData,
): Promise<SeserahanActionState> {
  await requireUser(itemsPath(weddingId));
  const parsed = itemInputSchema.safeParse({
    name: formData.get("name"),
    notes: formData.get("notes") ?? "",
    quantity: formData.get("quantity") ?? "1",
    amount: formData.get("amount") ?? "",
  });
  if (!idSchema.safeParse(weddingId).success || !parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const { error } = await supabase.from("seserahan_items").insert({
    wedding_id: weddingId,
    name: parsed.data.name,
    notes: parsed.data.notes,
    quantity: parsed.data.quantity,
    estimated_amount: parsed.data.estimatedAmount,
  });
  if (error) return { error: errorFor(error) };
  revalidatePath(itemsPath(weddingId));
  return { ok: true };
}

export async function setItemStatus(
  weddingId: string,
  itemId: string,
  status: string,
): Promise<SeserahanActionState> {
  await requireUser(itemsPath(weddingId));
  const parsed = z.enum(ITEM_STATUSES).safeParse(status);
  if (
    !idSchema.safeParse(weddingId).success ||
    !idSchema.safeParse(itemId).success ||
    !parsed.success
  ) {
    return { error: "invalidInput" };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("seserahan_items")
    .update({ status: parsed.data })
    .eq("id", itemId)
    .eq("wedding_id", weddingId);
  if (error) return { error: errorFor(error) };
  revalidatePath(itemsPath(weddingId));
  return { ok: true };
}

/** Tautan anggaran butuh seserahan:edit dan budget:edit (trigger di database yang memutuskan). */
export async function linkBudget(
  weddingId: string,
  itemId: string,
  budgetItemId: string | null,
): Promise<SeserahanActionState> {
  await requireUser(itemsPath(weddingId));
  if (
    !idSchema.safeParse(weddingId).success ||
    !idSchema.safeParse(itemId).success ||
    (budgetItemId !== null && !idSchema.safeParse(budgetItemId).success)
  ) {
    return { error: "invalidInput" };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("seserahan_items")
    .update({ budget_item_id: budgetItemId })
    .eq("id", itemId)
    .eq("wedding_id", weddingId);
  if (error) return { error: errorFor(error) };
  revalidatePath(itemsPath(weddingId));
  return { ok: true };
}

export async function deleteItem(weddingId: string, itemId: string): Promise<SeserahanActionState> {
  await requireUser(itemsPath(weddingId));
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(itemId).success) {
    return { error: "invalidInput" };
  }
  const supabase = await createClient();
  const { data: row } = await supabase
    .from("seserahan_items")
    .select("photo_path")
    .eq("id", itemId)
    .eq("wedding_id", weddingId)
    .maybeSingle();
  const { error } = await supabase
    .from("seserahan_items")
    .delete()
    .eq("id", itemId)
    .eq("wedding_id", weddingId);
  if (error) return { error: errorFor(error) };
  if (row?.photo_path) await supabase.storage.from(SESERAHAN_BUCKET).remove([row.photo_path]);
  revalidatePath(itemsPath(weddingId));
  return { ok: true };
}

/** Langkah 1 unggah foto: signed URL dengan sesi pengguna; kebijakan Storage yang memutuskan. */
export async function preparePhotoUpload(
  weddingId: string,
  meta: { mimeType: PhotoMime; size: number },
): Promise<{ path: string; token: string } | { error: SeserahanError }> {
  await requireUser(itemsPath(weddingId));
  const parsed = photoMetaSchema.safeParse(meta);
  if (!idSchema.safeParse(weddingId).success || !parsed.success) return { error: "invalidInput" };
  const supabase = await createClient();
  const path = seserahanPhotoPath(weddingId, randomUUID(), parsed.data.mimeType);
  const { data, error } = await supabase.storage.from(SESERAHAN_BUCKET).createSignedUploadUrl(path);
  if (error)
    return { error: /row-level security|403/i.test(error.message) ? "forbidden" : "generic" };
  return { path, token: data.token };
}

/** Langkah 2: pasang foto ke item dan hapus foto lama. */
export async function confirmPhoto(
  weddingId: string,
  itemId: string,
  path: string,
): Promise<SeserahanActionState> {
  await requireUser(itemsPath(weddingId));
  if (
    !idSchema.safeParse(weddingId).success ||
    !idSchema.safeParse(itemId).success ||
    !isSeserahanPhotoPath(path, weddingId)
  ) {
    return { error: "invalidInput" };
  }
  const supabase = await createClient();
  const { data: previous } = await supabase
    .from("seserahan_items")
    .select("photo_path")
    .eq("id", itemId)
    .eq("wedding_id", weddingId)
    .maybeSingle();
  const { data: updated, error } = await supabase
    .from("seserahan_items")
    .update({ photo_path: path })
    .eq("id", itemId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error || !updated?.length) {
    await supabase.storage.from(SESERAHAN_BUCKET).remove([path]);
    return { error: error ? errorFor(error) : "forbidden" };
  }
  if (previous?.photo_path && previous.photo_path !== path) {
    await supabase.storage.from(SESERAHAN_BUCKET).remove([previous.photo_path]);
  }
  revalidatePath(itemsPath(weddingId));
  return { ok: true };
}

export async function updateItem(
  weddingId: string,
  itemId: string,
  _state: SeserahanActionState,
  formData: FormData,
): Promise<SeserahanActionState> {
  await requireUser(itemsPath(weddingId));
  const parsed = itemInputSchema.safeParse({
    name: formData.get("name"),
    notes: formData.get("notes") ?? "",
    quantity: formData.get("quantity") ?? "1",
    amount: formData.get("amount") ?? "",
  });
  if (
    !idSchema.safeParse(weddingId).success ||
    !idSchema.safeParse(itemId).success ||
    !parsed.success
  ) {
    return { error: "invalidInput" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("seserahan_items")
    .update({
      name: parsed.data.name,
      notes: parsed.data.notes,
      quantity: parsed.data.quantity,
      estimated_amount: parsed.data.estimatedAmount,
    })
    .eq("id", itemId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: errorFor(error) };
  if (!data?.length) return { error: "forbidden" };
  revalidatePath(itemsPath(weddingId));
  return { ok: true };
}

export async function createPerson(
  weddingId: string,
  _state: SeserahanActionState,
  formData: FormData,
): Promise<SeserahanActionState> {
  await requireUser(peoplePath(weddingId));
  const parsed = personInputSchema.safeParse({
    name: formData.get("name"),
    role: formData.get("role") ?? "",
    size: formData.get("size") ?? "",
    color: formData.get("color") ?? "",
    notes: formData.get("notes") ?? "",
  });
  if (!idSchema.safeParse(weddingId).success || !parsed.success) return { error: "invalidInput" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("uniform_people")
    .insert({ wedding_id: weddingId, ...parsed.data });
  if (error) return { error: errorFor(error) };
  revalidatePath(peoplePath(weddingId));
  return { ok: true };
}

export async function updatePerson(
  weddingId: string,
  personId: string,
  _state: SeserahanActionState,
  formData: FormData,
): Promise<SeserahanActionState> {
  await requireUser(peoplePath(weddingId));
  const parsed = personInputSchema.safeParse({
    name: formData.get("name"),
    role: formData.get("role") ?? "",
    size: formData.get("size") ?? "",
    color: formData.get("color") ?? "",
    notes: formData.get("notes") ?? "",
  });
  if (
    !idSchema.safeParse(weddingId).success ||
    !idSchema.safeParse(personId).success ||
    !parsed.success
  ) {
    return { error: "invalidInput" };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("uniform_people")
    .update(parsed.data)
    .eq("id", personId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: errorFor(error) };
  if (!data?.length) return { error: "forbidden" };
  revalidatePath(peoplePath(weddingId));
  return { ok: true };
}

export async function setPersonStatus(
  weddingId: string,
  personId: string,
  status: string,
): Promise<SeserahanActionState> {
  await requireUser(peoplePath(weddingId));
  const parsed = z.enum(PERSON_STATUSES).safeParse(status);
  if (
    !idSchema.safeParse(weddingId).success ||
    !idSchema.safeParse(personId).success ||
    !parsed.success
  ) {
    return { error: "invalidInput" };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("uniform_people")
    .update({ status: parsed.data })
    .eq("id", personId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: errorFor(error) };
  if (!data?.length) return { error: "forbidden" };
  revalidatePath(peoplePath(weddingId));
  return { ok: true };
}

export async function deletePerson(
  weddingId: string,
  personId: string,
): Promise<SeserahanActionState> {
  await requireUser(peoplePath(weddingId));
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(personId).success) {
    return { error: "invalidInput" };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("uniform_people")
    .delete()
    .eq("id", personId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: errorFor(error) };
  if (!data?.length) return { error: "forbidden" };
  revalidatePath(peoplePath(weddingId));
  return { ok: true };
}
