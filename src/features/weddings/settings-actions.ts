"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/features/auth/session";
import { refreshPublicInvitation } from "@/features/invitation/refresh";
import { writeAuditLog } from "@/lib/audit";
import { collectWeddingStoragePaths, removeWeddingStoragePaths } from "@/lib/storage-buckets";
import { weddingDatesChanged } from "./date-check";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { executePermanentWeddingDelete } from "./permanent-delete";
import { weddingSettingsSchema } from "./settings-schema";

export type SettingsActionState = {
  error?: "invalidInput" | "forbidden" | "generic";
  saved?: boolean;
  /** Tanggal pernikahan berubah: sesi, rundown, dan tenggat belum ikut bergeser. */
  dateChanged?: boolean;
};

export type PermanentDeleteActionState = {
  error?: "invalidInput" | "forbidden" | "confirmMismatch" | "generic";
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
  const { data: before } = await supabase
    .from("weddings")
    .select("date_start, date_end")
    .eq("id", weddingId)
    .maybeSingle();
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
  await refreshPublicInvitation(weddingId);
  const dateChanged = before
    ? weddingDatesChanged(
        {
          dateStart: (before.date_start as string | null) ?? null,
          dateEnd: (before.date_end as string | null) ?? null,
        },
        { dateStart: input.dateStart, dateEnd: input.dateEnd },
      )
    : false;
  return dateChanged ? { saved: true, dateChanged: true } : { saved: true };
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
  await refreshPublicInvitation(weddingId);
  return { saved: true };
}

export async function updateGuestQuotas(
  weddingId: string,
  _state: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  await requireUser(`/app/w/${weddingId}/tamu`);
  if (!idSchema.safeParse(weddingId).success) return { error: "invalidInput" };

  const parseOptionalQuota = (key: string) => {
    const raw = String(formData.get(key) ?? "").trim();
    if (raw === "") return { ok: true as const, value: null as number | null };
    if (!/^\d+$/.test(raw)) return { ok: false as const, value: null };
    const n = Number(raw);
    if (!Number.isSafeInteger(n) || n < 0 || n > 100_000) {
      return { ok: false as const, value: null };
    }
    return { ok: true as const, value: n };
  };

  const groom = parseOptionalQuota("guestQuotaGroom");
  const bride = parseOptionalQuota("guestQuotaBride");
  if (!groom.ok || !bride.ok) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("weddings")
    .update({
      guest_quota_groom: groom.value,
      guest_quota_bride: bride.value,
    })
    .eq("id", weddingId)
    .select("id");
  if (error) return { error: errorKey(error) };
  if (!data?.length) return { error: "forbidden" };

  revalidatePath(`/app/w/${weddingId}/tamu`);
  revalidateWedding(weddingId);
  return { saved: true };
}

export async function deleteWeddingPermanently(
  weddingId: string,
  _state: PermanentDeleteActionState,
  formData: FormData,
): Promise<PermanentDeleteActionState> {
  const user = await requireUser(settingsPath(weddingId));
  if (!idSchema.safeParse(weddingId).success) return { error: "invalidInput" };

  const rawConfirm = formData.get("confirmName");
  const confirmName = typeof rawConfirm === "string" ? rawConfirm.trim() : "";

  const supabase = await createClient();
  const [{ data: membership }, { data: wedding }] = await Promise.all([
    supabase
      .from("wedding_members")
      .select("role")
      .eq("wedding_id", weddingId)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.from("weddings").select("id, display_name").eq("id", weddingId).maybeSingle(),
  ]);

  if (!membership || membership.role !== "owner" || !wedding) {
    return { error: "forbidden" };
  }

  if (confirmName !== wedding.display_name.trim()) {
    return { error: "confirmMismatch" };
  }

  const service = createServiceClient();
  try {
    await executePermanentWeddingDelete({
      weddingId,
      userId: user.id,
      collectStoragePaths: (id) => collectWeddingStoragePaths(service, id),
      deleteWeddingRow: async (id) => {
        const { error } = await supabase.from("weddings").delete().eq("id", id);
        if (error) throw new Error(error.code ?? error.message);
      },
      removeStoragePaths: async (refs) => {
        await removeWeddingStoragePaths(service, refs);
      },
      writeAudit: (entry) => writeAuditLog(entry),
    });
  } catch {
    return { error: "generic" };
  }

  revalidatePath("/app");
  redirect("/app?daftar=1");
}
