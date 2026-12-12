"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/session";
import { DEFAULT_TIMEZONE, isWeddingTimezone, localInputToInstant } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { invitationConfigSchema, type InvitationSection } from "./schema";

export type InvitationActionState = {
  error?: "invalidInput" | "forbidden" | "slugTaken" | "premiumRequired" | "generic";
  saved?: boolean;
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
  await requireUser(invitationPath(weddingId));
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
    supabase.from("weddings").select("timezone").eq("id", weddingId).maybeSingle(),
    supabase
      .from("invitations")
      .select("id, slug, published_at")
      .eq("wedding_id", weddingId)
      .maybeSingle(),
  ]);

  const rawTz = (wedding?.timezone as string | undefined) ?? DEFAULT_TIMEZONE;
  const tz = isWeddingTimezone(rawTz) ? rawTz : DEFAULT_TIMEZONE;
  const rsvpDeadline = parsed.data.rsvpDeadline
    ? localInputToInstant(parsed.data.rsvpDeadline, tz)
    : null;
  if (parsed.data.rsvpDeadline && !rsvpDeadline) return { error: "invalidInput" };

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

  const response = existing
    ? await supabase.from("invitations").update(payload).eq("wedding_id", weddingId).select("slug")
    : await supabase.from("invitations").insert(payload).select("slug");

  if (response.error) return { error: errorKey(response.error) };
  if (!response.data?.length) return { error: "forbidden" };

  const oldSlug = existing?.slug ? String(existing.slug).toLowerCase() : null;
  const newSlug = parsed.data.slug.toLowerCase();

  // Read-your-own-writes: segera segarkan cache `/u/[slug]` (Next.js 16 updateTag).
  if (oldSlug && oldSlug !== newSlug) updateTag(`invitation:${oldSlug}`);
  updateTag(`invitation:${newSlug}`);

  revalidateOwnerPages(weddingId);
  return { saved: true };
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

/** Menandai `sent_at` pada tamu saat owner mengklik tombol kirim WhatsApp (`wa.me`). */
export async function markGuestSent(weddingId: string, guestId: string): Promise<{ ok: boolean }> {
  await requireUser(`${invitationPath(weddingId)}/kirim`);
  if (!validIds(weddingId, guestId)) return { ok: false };

  const supabase = await createClient();
  const { error } = await supabase
    .from("guests")
    .update({ sent_at: new Date().toISOString() })
    .eq("id", guestId)
    .eq("wedding_id", weddingId);

  if (error) return { ok: false };
  revalidatePath(`${invitationPath(weddingId)}/kirim`);
  revalidatePath(`/app/w/${weddingId}/tamu`);
  return { ok: true };
}
