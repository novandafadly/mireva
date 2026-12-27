"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";
import { validateCustomsSelection } from "./render";

export type CustomsActionState = {
  error?: string;
  message?: string;
};

const idSchema = z.uuid();

function adatPath(weddingId: string): string {
  return `/app/w/${weddingId}/adat`;
}

export async function updateWeddingCustoms(
  weddingId: string,
  _state: CustomsActionState,
  formData: FormData,
): Promise<CustomsActionState> {
  await requireUser(adatPath(weddingId));
  if (!idSchema.safeParse(weddingId).success) return { error: "ID wedding tidak sah." };

  const raw = formData.getAll("customs").filter((v): v is string => typeof v === "string");

  const parsed = validateCustomsSelection(raw);
  if (!parsed.ok) {
    return {
      error:
        parsed.error === "too_many"
          ? "Pilih maksimal 2 adat untuk satu pernikahan."
          : "Pilihan adat tidak dikenali.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("weddings")
    .update({ customs: parsed.customs })
    .eq("id", weddingId);

  if (error) {
    return {
      error:
        error.code === "42501"
          ? "Hanya owner yang dapat mengubah pilihan adat."
          : "Gagal menyimpan adat.",
    };
  }

  revalidatePath(adatPath(weddingId));
  revalidatePath(`/app/w/${weddingId}/pengaturan`);
  return { message: "Pilihan adat diperbarui." };
}

export async function importCustomTemplateToChecklist(
  weddingId: string,
  customKey: string,
): Promise<void> {
  await requireUser(adatPath(weddingId));
  if (!idSchema.safeParse(weddingId).success) return;

  const supabase = await createClient();
  const { error } = await supabase.rpc("rpc_import_custom_template", {
    p_wedding_id: weddingId,
    p_custom_key: customKey,
  });
  if (error) throw new Error("Gagal mengimpor templat adat");

  revalidatePath(adatPath(weddingId));
  revalidatePath(`/app/w/${weddingId}/checklist`);
}
