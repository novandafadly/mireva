"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";
import { weddingSettingsSchema } from "./settings-schema";

export type SettingsActionState = {
  error?: "invalidInput" | "forbidden" | "generic";
  saved?: boolean;
};

const idSchema = z.uuid();

function settingsPath(weddingId: string): string {
  return `/app/w/${weddingId}/pengaturan`;
}

function revalidateWedding(weddingId: string): void {
  revalidatePath(settingsPath(weddingId));
  revalidatePath(`/app/w/${weddingId}/dasbor`);
  revalidatePath(`/app/w/${weddingId}/anggaran`);
  revalidatePath(`/app/w/${weddingId}/pengaturan/anggota`);
  revalidatePath("/app");
}

function errorKey(error: { code?: string }): SettingsActionState["error"] {
  if (error.code === "42501") return "forbidden";
  if (error.code === "23514") return "invalidInput";
  return "generic";
}

export async function updateWeddingSettings(
  weddingId: string,
  _state: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  await requireUser(settingsPath(weddingId));
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  const parsed = weddingSettingsSchema.safeParse({
    displayName: text("displayName"),
    partnerA: text("partnerA"),
    partnerB: text("partnerB"),
    dateMode: text("dateMode"),
    dateStart: text("dateStart"),
    dateEnd: text("dateEnd"),
    city: text("city"),
    timezone: text("timezone"),
    guestEstimate: text("guestEstimate"),
    totalBudget: text("totalBudget"),
  });
  if (!idSchema.safeParse(weddingId).success || !parsed.success) return { error: "invalidInput" };

  const input = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("weddings")
    .update({
      display_name: input.displayName,
      partner_a_name: input.partnerA,
      partner_b_name: input.partnerB,
      date_start: input.dateStart,
      date_end: input.dateEnd,
      date_is_final: input.dateIsFinal,
      city: input.city,
      timezone: input.timezone,
      guest_estimate: input.guestEstimate,
      total_budget: input.totalBudget,
    })
    .eq("id", weddingId)
    .select("id");
  if (error) return { error: errorKey(error) };
  if (!data?.length) return { error: "forbidden" };

  revalidateWedding(weddingId);
  return { saved: true };
}

export async function setWeddingStatus(
  weddingId: string,
  status: "active" | "archived",
  _state: SettingsActionState,
): Promise<SettingsActionState> {
  await requireUser(settingsPath(weddingId));
  if (!idSchema.safeParse(weddingId).success || !["active", "archived"].includes(status)) {
    return { error: "invalidInput" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("weddings")
    .update({ status })
    .eq("id", weddingId)
    .select("id");
  if (error) return { error: errorKey(error) };
  if (!data?.length) return { error: "forbidden" };

  revalidateWedding(weddingId);
  return { saved: true };
}
