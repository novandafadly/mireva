"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";

export type AssistantActionState = {
  status?: "applied" | "rejected" | "expired";
  error?: "invalidInput" | "forbidden" | "notPending" | "generic";
};

const idSchema = z.uuid();

/** Menyetujui atau menolak usulan AI. Penerapan terjadi di database di bawah sesi pengguna. */
export async function decideAction(
  weddingId: string,
  actionId: string,
  approve: boolean,
): Promise<AssistantActionState> {
  await requireUser(`/app/w/${weddingId}/asisten`);
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(actionId).success) {
    return { error: "invalidInput" };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("rpc_decide_ai_action", {
    p_action_id: actionId,
    p_approve: approve,
  });
  if (error) {
    if (error.code === "42501" || error.code === "P0002") return { error: "forbidden" };
    if (error.message.includes("ai_action_not_pending")) return { error: "notPending" };
    return { error: "generic" };
  }
  revalidatePath(`/app/w/${weddingId}/asisten`);
  revalidatePath(`/app/w/${weddingId}/checklist`);
  const status = (data as { status?: string } | null)?.status;
  return status === "applied" || status === "rejected" || status === "expired"
    ? { status }
    : { error: "generic" };
}
