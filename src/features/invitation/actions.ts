"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath, updateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { sessionsOutsideWeddingDates } from "@/features/weddings/date-check";
import { requireUser } from "@/features/auth/session";
import { writeAuditLog } from "@/lib/audit";
import { DEFAULT_TIMEZONE, isWeddingTimezone, localInputToInstant } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { getInvitationTemplate } from "@/invitation/templates";
import { validateCustomTheme } from "@/invitation/templates/theme";
import {
  extractInvitationMediaPaths,
  INVITATION_MEDIA_BUCKET,
  invitationAudioMetaSchema,
  invitationAudioPath,
  invitationImageMetaSchema,
  invitationMediaPath,
  type InvitationAudioMeta,
  type InvitationImageMeta,
} from "./media";
import { diffPaymentInfo } from "./payment-audit";
import { invitationConfigSchema, type InvitationSection } from "./schema";

export type InvitationActionState = {
  error?:
    | "invalidInput"
    | "forbidden"
    | "slugTaken"
    | "premiumRequired"
    | "lowContrast"
    | "sessionsOutsideDates"
    | "stale"
    | "generic";
  saved?: boolean;
  /** Versi tersimpan terbaru; dikirim balik pada simpan berikutnya untuk mendeteksi simpanan lain. */
  updatedAt?: string;
  /** Hanya simpan tema: versi sebelum simpan ini, supaya klien tahu simpanan tema ini berurutan dengan versinya. */
  previousUpdatedAt?: string;
};

const idSchema = z.uuid();
const validIds = (...ids: string[]) => ids.every((id) => idSchema.safeParse(id).success);

const text = (formData: FormData, key: string) => {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
};

function invitationPath(weddingId: string): string {
  return `/app/w/${weddingId}/undangan`;
}

function revalidateOwnerPages(weddingId: string) {
  revalidatePath(invitationPath(weddingId));
  revalidatePath(`${invitationPath(weddingId)}/pratinjau`);
  revalidatePath(`${invitationPath(weddingId)}/kirim`);
  revalidatePath(`/app/w/${weddingId}/dasbor`);
}

function errorKey(error: {
  code?: string;
  message?: string;
}): NonNullable<InvitationActionState["error"]> {
  if (error.message?.includes("premium_template_required")) return "premiumRequired";
  if (error.code === "42501") return "forbidden";
  if (error.code === "23505") return "slugTaken";
  if (error.code === "23514" || error.code === "23503") return "invalidInput";
  return "generic";
}

export async function saveInvitation(
  weddingId: string,
  _state: InvitationActionState,
  formData: FormData,
): Promise<InvitationActionState> {
  const user = await requireUser(invitationPath(weddingId));
  if (!validIds(weddingId)) return { error: "invalidInput" };

  let rawSections: unknown = [];
  try {
    rawSections = JSON.parse(text(formData, "sectionsJson"));
  } catch {
    return { error: "invalidInput" };
  }

  const parsed = invitationConfigSchema.safeParse({
    slug: text(formData, "slug"),
    templateKey: text(formData, "templateKey"),
    status: text(formData, "status") || "draft",
    rsvpDeadline: text(formData, "rsvpDeadline"),
    waMessageTemplate: text(formData, "waMessageTemplate"),
    sections: rawSections,
  });
  if (!parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const [{ data: wedding }, { data: existing }] = await Promise.all([
    supabase
      .from("weddings")
      .select("timezone, date_start, date_end")
      .eq("id", weddingId)
      .maybeSingle(),
    supabase
      .from("invitations")
      .select("id, slug, status, published_at, sections, updated_at")
      .eq("wedding_id", weddingId)
      .maybeSingle(),
  ]);

  const rawTz = (wedding?.timezone as string | undefined) ?? DEFAULT_TIMEZONE;
  const tz = isWeddingTimezone(rawTz) ? rawTz : DEFAULT_TIMEZONE;
  const rsvpDeadline = parsed.data.rsvpDeadline
    ? localInputToInstant(parsed.data.rsvpDeadline, tz)
    : null;
  if (parsed.data.rsvpDeadline && !rsvpDeadline) return { error: "invalidInput" };

  // Menerbitkan undangan saat tanggal sesi tidak cocok dengan tanggal pernikahan akan
  // menampilkan dua tanggal kepada tamu, jadi tahan dulu sampai sesinya diperiksa.
  if (parsed.data.status === "published" && existing?.status !== "published") {
    const { data: sessionRows, error: sessionsError } = await supabase
      .from("event_sessions")
      .select("name, starts_at")
      .eq("wedding_id", weddingId);
    if (sessionsError) return { error: "generic" };
    const outside = sessionsOutsideWeddingDates(
      (sessionRows ?? []).map((row) => ({
        name: row.name as string,
        startsAt: (row.starts_at as string | null) ?? null,
      })),
      {
        dateStart: (wedding?.date_start as string | null | undefined) ?? null,
        dateEnd: (wedding?.date_end as string | null | undefined) ?? null,
      },
      tz,
    );
    if (outside.length > 0) return { error: "sessionsOutsideDates" };
  }

  // Versi yang dibuka pemilik harus sama dengan yang tersimpan. Bila kolaborator lain sudah
  // menyimpan, menimpa akan menghapus isi dan foto yang ia tambahkan.
  const expectedUpdatedAt = text(formData, "expectedUpdatedAt");
  const storedUpdatedAt = (existing?.updated_at as string | undefined) ?? "";
  if (existing && expectedUpdatedAt && expectedUpdatedAt !== storedUpdatedAt) {
    return { error: "stale" };
  }

  const publishedAt =
    parsed.data.status === "published"
      ? ((existing?.published_at as string | null | undefined) ?? new Date().toISOString())
      : null;

  const payload = {
    wedding_id: weddingId,
    slug: parsed.data.slug,
    template_key: parsed.data.templateKey,
    status: parsed.data.status,
    sections: parsed.data.sections as InvitationSection[],
    rsvp_deadline: rsvpDeadline,
    wa_message_template: parsed.data.waMessageTemplate,
    published_at: publishedAt,
  };

  let update = supabase.from("invitations").update(payload).eq("wedding_id", weddingId);
  // Syarat versi ikut di UPDATE supaya pemeriksaan dan penulisan tidak bisa terselip simpanan lain.
  if (existing && expectedUpdatedAt) update = update.eq("updated_at", expectedUpdatedAt);
  const response = existing
    ? await update.select("slug, updated_at")
    : await supabase.from("invitations").insert(payload).select("slug, updated_at");

  if (response.error) return { error: errorKey(response.error) };
  if (!response.data?.length) {
    return { error: existing && expectedUpdatedAt ? "stale" : "forbidden" };
  }

  if (existing?.sections) {
    const oldPaths = extractInvitationMediaPaths(existing.sections, weddingId);
    const keepPaths = new Set(extractInvitationMediaPaths(parsed.data.sections, weddingId));
    const orphanPaths = oldPaths.filter((path) => !keepPaths.has(path));
    if (orphanPaths.length > 0) {
      await supabase.storage
        .from(INVITATION_MEDIA_BUCKET)
        .remove(orphanPaths)
        .catch(() => undefined);
    }
  }

  // Jejak perubahan rekening/QRIS: jumlahnya saja, tanpa nomor rekening atau alamat gambar.
  const paymentChange = existing
    ? diffPaymentInfo(existing.sections as unknown[] | null, parsed.data.sections)
    : diffPaymentInfo(null, parsed.data.sections);
  if (paymentChange) {
    after(async () => {
      await writeAuditLog({
        weddingId,
        actorType: "user",
        actorId: user.id,
        action: "invitation.payment_info_changed",
        entityType: "invitation",
        entityId: existing?.id ? String(existing.id) : null,
        meta: { ...paymentChange },
      });
    });
  }

  const oldSlug = existing?.slug ? String(existing.slug).toLowerCase() : null;
  const newSlug = parsed.data.slug.toLowerCase();

  // Read-your-own-writes: segera segarkan cache `/u/[slug]` (Next.js 16 updateTag).
  if (oldSlug && oldSlug !== newSlug) updateTag(`invitation:${oldSlug}`);
  updateTag(`invitation:${newSlug}`);

  revalidateOwnerPages(weddingId);
  const savedAt = response.data[0]?.updated_at;
  return typeof savedAt === "string" ? { saved: true, updatedAt: savedAt } : { saved: true };
}

export async function toggleMessageHidden(
  weddingId: string,
  messageId: string,
  hide: boolean,
  _state: InvitationActionState,
): Promise<InvitationActionState> {
  await requireUser(invitationPath(weddingId));
  if (!validIds(weddingId, messageId)) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("guest_messages")
    .update({ is_hidden: hide })
    .eq("id", messageId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: errorKey(error) };
  if (!data?.length) return { error: "forbidden" };

  const { data: inv } = await supabase
    .from("invitations")
    .select("slug")
    .eq("wedding_id", weddingId)
    .maybeSingle();
  if (inv?.slug) {
    updateTag(`invitation:${String(inv.slug).toLowerCase()}`);
  }

  revalidateOwnerPages(weddingId);
  return { saved: true };
}

/** Mengubah status `sent_at` pada tamu (sudah / belum dikirim) dengan pengecekan hasil RLS. */
export async function setGuestSentStatus(
  weddingId: string,
  guestId: string,
  sent: boolean,
): Promise<{
  ok: boolean;
  sentAt?: string | null;
  error?: "forbidden" | "invalidInput" | "generic";
}> {
  await requireUser(`${invitationPath(weddingId)}/kirim`);
  if (!validIds(weddingId, guestId)) return { ok: false, error: "invalidInput" };

  const sentAt = sent ? new Date().toISOString() : null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("guests")
    .update({ sent_at: sentAt })
    .eq("id", guestId)
    .eq("wedding_id", weddingId)
    .select("id, sent_at");

  if (error) return { ok: false, error: error.code === "42501" ? "forbidden" : "generic" };
  if (!data?.length) return { ok: false, error: "forbidden" };

  revalidatePath(`${invitationPath(weddingId)}/kirim`);
  revalidatePath(`/app/w/${weddingId}/tamu`);
  return { ok: true, sentAt: (data[0]?.sent_at as string | null) ?? null };
}

/** Menandai `sent_at` pada tamu saat owner mengklik tombol kirim WhatsApp (`wa.me`). */
export async function markGuestSent(weddingId: string, guestId: string): Promise<{ ok: boolean }> {
  const result = await setGuestSentStatus(weddingId, guestId, true);
  return { ok: result.ok };
}

/** Tema kustom (warna + font). Kolom kosong atau `reset` mengembalikan ke tema template. */
export async function saveInvitationTheme(
  weddingId: string,
  _state: InvitationActionState,
  formData: FormData,
): Promise<InvitationActionState> {
  await requireUser(invitationPath(weddingId));
  if (!validIds(weddingId)) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("invitations")
    .select("slug, template_key, updated_at")
    .eq("wedding_id", weddingId)
    .maybeSingle();
  if (!existing) return { error: "invalidInput" };

  let theme: unknown = {};
  if (text(formData, "intent") !== "reset") {
    const result = validateCustomTheme(
      {
        accent: text(formData, "accent").toLowerCase(),
        accentSoft: text(formData, "accentSoft").toLowerCase(),
        pageBg: text(formData, "pageBg").toLowerCase(),
        ...(text(formData, "font") ? { font: text(formData, "font") } : {}),
      },
      getInvitationTemplate(existing.template_key as string),
    );
    if (!result.ok) return { error: result.error };
    theme = result.theme;
  }

  const previousUpdatedAt =
    typeof existing.updated_at === "string" ? existing.updated_at : undefined;
  let update = supabase
    .from("invitations")
    .update({ theme: theme as never })
    .eq("wedding_id", weddingId);
  // Simpan tema hanya menimpa warna dan font, tetapi memajukan versi undangan. Menguncinya ke
  // versi yang baru dibaca menjaga urutan versi tetap jujur bila ada simpanan lain di antaranya.
  if (previousUpdatedAt) update = update.eq("updated_at", previousUpdatedAt);
  const response = await update.select("slug, updated_at");
  if (response.error) return { error: errorKey(response.error) };
  if (!response.data?.length) return { error: previousUpdatedAt ? "stale" : "forbidden" };

  updateTag(`invitation:${String(existing.slug).toLowerCase()}`);
  revalidateOwnerPages(weddingId);
  const savedAt = response.data[0]?.updated_at;
  return {
    saved: true,
    ...(typeof savedAt === "string" ? { updatedAt: savedAt } : {}),
    ...(previousUpdatedAt ? { previousUpdatedAt } : {}),
  };
}

/**
 * Langkah 1 unggah foto undangan ke bucket publik `invitation-media`.
 * Memakai sesi RLS pengguna (tanpa service_role); kebijakan Storage yang memutus izin `invitation:edit`.
 */
export async function prepareInvitationImageUpload(
  weddingId: string,
  meta: InvitationImageMeta,
): Promise<
  | { path: string; token: string; publicUrl: string }
  | { error: "invalidInput" | "forbidden" | "generic" }
> {
  await requireUser(invitationPath(weddingId));
  const parsed = invitationImageMetaSchema.safeParse(meta);
  if (!validIds(weddingId) || !parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const path = invitationMediaPath(weddingId, parsed.data.slot, randomUUID(), parsed.data.mimeType);
  const { data, error } = await supabase.storage
    .from(INVITATION_MEDIA_BUCKET)
    .createSignedUploadUrl(path);
  if (error || !data) {
    return {
      error: error && /row-level security|403/i.test(error.message) ? "forbidden" : "generic",
    };
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(INVITATION_MEDIA_BUCKET).getPublicUrl(path);
  return { path, token: data.token, publicUrl };
}

/**
 * Langkah 1 unggah audio latar undangan (MP3/M4A/OGG, maks. 5 MB) ke bucket `invitation-media`.
 * Wajib menyatakan izin/hak pakai (`rightsConfirmed === true`) dan memakai sesi RLS pengguna.
 */
export async function prepareInvitationAudioUpload(
  weddingId: string,
  meta: InvitationAudioMeta,
): Promise<
  | { path: string; token: string; publicUrl: string }
  | { error: "invalidInput" | "forbidden" | "generic" }
> {
  await requireUser(invitationPath(weddingId));
  const parsed = invitationAudioMetaSchema.safeParse(meta);
  if (!validIds(weddingId) || !parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const path = invitationAudioPath(weddingId, randomUUID(), parsed.data.mimeType);
  const { data, error } = await supabase.storage
    .from(INVITATION_MEDIA_BUCKET)
    .createSignedUploadUrl(path);
  if (error || !data) {
    return {
      error: error && /row-level security|403/i.test(error.message) ? "forbidden" : "generic",
    };
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(INVITATION_MEDIA_BUCKET).getPublicUrl(path);
  return { path, token: data.token, publicUrl };
}
