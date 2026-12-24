"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";

export type NotificationActionResult = { ok?: boolean; error?: "invalidInput" | "generic" };

const idSchema = z.uuid();

export async function markNotificationRead(
  weddingId: string,
  notificationId: string,
): Promise<NotificationActionResult> {
  const user = await requireUser(`/app/w/${weddingId}/dasbor`);
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(notificationId).success) {
    return { error: "invalidInput" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", notificationId)
    .eq("wedding_id", weddingId)
    .eq("user_id", user.id)
    .is("read_at", null);

  if (error) return { error: "generic" };
  revalidatePath(`/app/w/${weddingId}`, "layout");
  return { ok: true };
}

export async function markAllNotificationsRead(
  weddingId: string,
): Promise<NotificationActionResult> {
  const user = await requireUser(`/app/w/${weddingId}/dasbor`);
  if (!idSchema.safeParse(weddingId).success) {
    return { error: "invalidInput" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("wedding_id", weddingId)
    .eq("user_id", user.id)
    .is("read_at", null);

  if (error) return { error: "generic" };
  revalidatePath(`/app/w/${weddingId}`, "layout");
  return { ok: true };
}
