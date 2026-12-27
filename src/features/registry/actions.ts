"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";
import { registryItemSchema } from "./schema";

export type RegistryActionState = {
  error?: string;
  saved?: boolean;
};

const idSchema = z.uuid();

function registryPath(weddingId: string): string {
  return `/app/w/${weddingId}/kado`;
}

export async function createRegistryItem(
  weddingId: string,
  _state: RegistryActionState,
  formData: FormData,
): Promise<RegistryActionState> {
  await requireUser(registryPath(weddingId));
  if (!idSchema.safeParse(weddingId).success) return { error: "ID wedding tidak sah." };

  const text = (k: string) => {
    const v = formData.get(k);
    return typeof v === "string" ? v : "";
  };

  const parsed = registryItemSchema.safeParse({
    title: text("title"),
    description: text("description"),
    mode: text("mode"),
    targetAmountRaw: text("targetAmount"),
    externalUrl: text("externalUrl"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Periksa isian wishlist." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("registry_items").insert({
    wedding_id: weddingId,
    title: parsed.data.title,
    description: parsed.data.description,
    mode: parsed.data.mode,
    target_amount: parsed.data.targetAmount,
    external_url: parsed.data.externalUrl,
  });

  if (error) {
    return {
      error:
        error.code === "42501" ? "Tidak punya izin mengubah wishlist." : "Gagal menyimpan item.",
    };
  }

  revalidatePath(registryPath(weddingId));
  return { saved: true };
}

export async function deleteRegistryItem(weddingId: string, itemId: string): Promise<void> {
  await requireUser(registryPath(weddingId));
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(itemId).success) return;

  const supabase = await createClient();
  const { error } = await supabase
    .from("registry_items")
    .delete()
    .eq("id", itemId)
    .eq("wedding_id", weddingId);
  if (error) throw new Error("Gagal menghapus item wishlist");
  revalidatePath(registryPath(weddingId));
}

export async function confirmRegistryClaim(weddingId: string, claimId: string): Promise<void> {
  await requireUser(registryPath(weddingId));
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(claimId).success) return;

  const supabase = await createClient();
  const { error } = await supabase.rpc("rpc_confirm_registry_claim", {
    p_wedding_id: weddingId,
    p_claim_id: claimId,
  });
  if (error) throw new Error("Gagal mengonfirmasi klaim");
  revalidatePath(registryPath(weddingId));
  revalidatePath(`/app/w/${weddingId}/hari-h`);
}

export async function cancelRegistryClaim(weddingId: string, claimId: string): Promise<void> {
  await requireUser(registryPath(weddingId));
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(claimId).success) return;

  const supabase = await createClient();
  const { error } = await supabase
    .from("registry_claims")
    .update({ status: "cancelled" })
    .eq("id", claimId)
    .eq("wedding_id", weddingId);
  if (error) throw new Error("Gagal membatalkan klaim");
  revalidatePath(registryPath(weddingId));
}
