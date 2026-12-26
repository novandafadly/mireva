"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { removeObjects } from "@/features/attachments/storage";
import { requireUser } from "@/features/auth/session";
import { canEdit } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { createClient } from "@/lib/supabase/server";
import {
  canLinkVendorToBudget,
  linkOfferSchema,
  vendorOfferSchema,
  vendorSchema,
  type SchedulePaymentKind,
} from "./schema";
import { planVendorSchedule } from "./payment-dedupe";

export type VendorActionState = {
  error?: "invalidInput" | "forbidden" | "notFound" | "generic";
  saved?: boolean;
  /** Belum ada yang disimpan: pengguna perlu mengonfirmasi dulu (ganti jadwal lama, item ganda). */
  needsConfirm?: {
    replaceCount: number;
    replaceTotal: number;
    existingItem?: { id: string; name: string };
    /** Sidik isian dan dampak yang diminta untuk dikonfirmasi; dikirim balik saat konfirmasi. */
    token: string;
  };
};

const idSchema = z.uuid();
const validIds = (...ids: string[]) => ids.every((id) => idSchema.safeParse(id).success);

const text = (formData: FormData, key: string) => {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
};

function vendorsPath(weddingId: string): string {
  return `/app/w/${weddingId}/vendor`;
}

function vendorDetailPath(weddingId: string, vendorId: string): string {
  return `/app/w/${weddingId}/vendor/${vendorId}`;
}

function revalidateVendors(weddingId: string, vendorId?: string) {
  revalidatePath(vendorsPath(weddingId));
  revalidatePath(`${vendorsPath(weddingId)}/bandingkan`);
  if (vendorId) revalidatePath(vendorDetailPath(weddingId, vendorId));
}

function revalidateBudgetAndDashboard(weddingId: string) {
  revalidatePath(`/app/w/${weddingId}/anggaran`);
  revalidatePath(`/app/w/${weddingId}/anggaran/pembayaran`);
  revalidatePath(`/app/w/${weddingId}/dasbor`);
}

function errorKey(error: { code?: string }): NonNullable<VendorActionState["error"]> {
  if (error.code === "42501") return "forbidden";
  if (error.code === "23503" || error.code === "23514") return "invalidInput";
  return "generic";
}

function paymentLabel(kind: SchedulePaymentKind, vendorName: string): string {
  const prefix = kind === "dp" ? "Uang muka (DP)" : kind === "termin" ? "Termin" : "Pelunasan";
  return `${prefix} - ${vendorName}`.slice(0, 120);
}

// --- Vendor CRUD -----------------------------------------------------------

export async function createVendor(
  weddingId: string,
  _state: VendorActionState,
  formData: FormData,
): Promise<VendorActionState> {
  await requireUser(vendorsPath(weddingId));
  const parsed = vendorSchema.safeParse({
    categoryId: text(formData, "categoryId"),
    name: text(formData, "name"),
    contactName: text(formData, "contactName"),
    phone: text(formData, "phone"),
    email: text(formData, "email"),
    instagram: text(formData, "instagram"),
    website: text(formData, "website"),
    status: text(formData, "status") || "survey",
    notes: text(formData, "notes"),
    rating: text(formData, "rating"),
  });
  if (!validIds(weddingId) || !parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vendors")
    .insert({
      wedding_id: weddingId,
      category_id: parsed.data.categoryId,
      name: parsed.data.name,
      contact_name: parsed.data.contactName,
      phone: parsed.data.phone,
      email: parsed.data.email,
      instagram: parsed.data.instagram,
      website: parsed.data.website,
      status: parsed.data.status,
      notes: parsed.data.notes,
      rating: parsed.data.rating,
    })
    .select("id");
  if (error) return { error: errorKey(error) };
  if (!data?.length) return { error: "forbidden" };

  revalidateVendors(weddingId, data[0].id as string);
  return { saved: true };
}

export async function updateVendor(
  weddingId: string,
  vendorId: string,
  _state: VendorActionState,
  formData: FormData,
): Promise<VendorActionState> {
  await requireUser(vendorDetailPath(weddingId, vendorId));
  const parsed = vendorSchema.safeParse({
    categoryId: text(formData, "categoryId"),
    name: text(formData, "name"),
    contactName: text(formData, "contactName"),
    phone: text(formData, "phone"),
    email: text(formData, "email"),
    instagram: text(formData, "instagram"),
    website: text(formData, "website"),
    status: text(formData, "status") || "survey",
    notes: text(formData, "notes"),
    rating: text(formData, "rating"),
  });
  if (!validIds(weddingId, vendorId) || !parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vendors")
    .update({
      category_id: parsed.data.categoryId,
      name: parsed.data.name,
      contact_name: parsed.data.contactName,
      phone: parsed.data.phone,
      email: parsed.data.email,
      instagram: parsed.data.instagram,
      website: parsed.data.website,
      status: parsed.data.status,
      notes: parsed.data.notes,
      rating: parsed.data.rating,
    })
    .eq("id", vendorId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: errorKey(error) };
  if (!data?.length) return { error: "forbidden" };

  revalidateVendors(weddingId, vendorId);
  return { saved: true };
}

/**
 * Menghapus vendor beserta seluruh objek Storage lampiran terkait.
 * Objek Storage dihapus lebih dulu sebelum menghapus baris DB (menghindari objek yatim).
 */
export async function deleteVendor(
  weddingId: string,
  vendorId: string,
  _state: VendorActionState,
): Promise<VendorActionState> {
  const user = await requireUser(vendorDetailPath(weddingId, vendorId));
  if (!validIds(weddingId, vendorId)) return { error: "invalidInput" };

  const context = await getWeddingContext(weddingId, user.id);
  if (!context || !canEdit(context, "vendors")) return { error: "forbidden" };

  const supabase = await createClient();
  const { data: attachments } = await supabase
    .from("attachments")
    .select("path")
    .eq("wedding_id", weddingId)
    .eq("entity_type", "vendor")
    .eq("entity_id", vendorId);

  await removeObjects(
    supabase,
    (attachments ?? []).map((row) => row.path as string),
  );

  const { data, error } = await supabase
    .from("vendors")
    .delete()
    .eq("id", vendorId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: errorKey(error) };
  if (!data?.length) return { error: "forbidden" };

  revalidateVendors(weddingId);
  revalidateBudgetAndDashboard(weddingId);
  redirect(vendorsPath(weddingId));
}

// --- Penawaran (Offers) ----------------------------------------------------

export async function addVendorOffer(
  weddingId: string,
  vendorId: string,
  _state: VendorActionState,
  formData: FormData,
): Promise<VendorActionState> {
  await requireUser(vendorDetailPath(weddingId, vendorId));
  const parsed = vendorOfferSchema.safeParse({
    packageName: text(formData, "packageName"),
    price: text(formData, "price"),
    inclusions: text(formData, "inclusions"),
    notes: text(formData, "notes"),
  });
  if (!validIds(weddingId, vendorId) || !parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vendor_offers")
    .insert({
      wedding_id: weddingId,
      vendor_id: vendorId,
      package_name: parsed.data.packageName,
      price: parsed.data.price,
      inclusions: parsed.data.inclusions,
      notes: parsed.data.notes,
    })
    .select("id");
  if (error) return { error: errorKey(error) };
  if (!data?.length) return { error: "forbidden" };

  revalidateVendors(weddingId, vendorId);
  return { saved: true };
}

export async function updateVendorOffer(
  weddingId: string,
  vendorId: string,
  offerId: string,
  _state: VendorActionState,
  formData: FormData,
): Promise<VendorActionState> {
  await requireUser(vendorDetailPath(weddingId, vendorId));
  const parsed = vendorOfferSchema.safeParse({
    packageName: text(formData, "packageName"),
    price: text(formData, "price"),
    inclusions: text(formData, "inclusions"),
    notes: text(formData, "notes"),
  });
  if (!validIds(weddingId, vendorId, offerId) || !parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vendor_offers")
    .update({
      package_name: parsed.data.packageName,
      price: parsed.data.price,
      inclusions: parsed.data.inclusions,
      notes: parsed.data.notes,
    })
    .eq("id", offerId)
    .eq("vendor_id", vendorId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: errorKey(error) };
  if (!data?.length) return { error: "forbidden" };

  revalidateVendors(weddingId, vendorId);
  return { saved: true };
}

export async function deleteVendorOffer(
  weddingId: string,
  vendorId: string,
  offerId: string,
  _state: VendorActionState,
): Promise<VendorActionState> {
  await requireUser(vendorDetailPath(weddingId, vendorId));
  if (!validIds(weddingId, vendorId, offerId)) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vendor_offers")
    .delete()
    .eq("id", offerId)
    .eq("vendor_id", vendorId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: errorKey(error) };
  if (!data?.length) return { error: "forbidden" };

  revalidateVendors(weddingId, vendorId);
  return { saved: true };
}

/**
 * Pilih penawaran dan tautkan ke item anggaran + buat jadwal pembayaran (DP/termin/pelunasan).
 * Mensyaratkan RBAC ganda: `vendors: edit` DAN `budget: edit` (diperiksa di server dan RLS).
 */
export async function selectOfferAndLinkBudget(
  weddingId: string,
  vendorId: string,
  _state: VendorActionState,
  formData: FormData,
): Promise<VendorActionState> {
  const user = await requireUser(vendorDetailPath(weddingId, vendorId));
  if (!validIds(weddingId, vendorId)) return { error: "invalidInput" };

  const context = await getWeddingContext(weddingId, user.id);
  if (!context || !canLinkVendorToBudget(context)) return { error: "forbidden" };

  const parsed = linkOfferSchema.safeParse({
    offerId: text(formData, "offerId"),
    budgetItemId: text(formData, "budgetItemId"),
    newItemName: text(formData, "newItemName"),
    updateEstimate: text(formData, "updateEstimate"),
    dpAmount: text(formData, "dpAmount"),
    dpDueDate: text(formData, "dpDueDate"),
    terminAmount: text(formData, "terminAmount"),
    terminDueDate: text(formData, "terminDueDate"),
    pelunasanAmount: text(formData, "pelunasanAmount"),
    pelunasanDueDate: text(formData, "pelunasanDueDate"),
  });
  if (!parsed.success) return { error: "invalidInput" };
  const confirmed = text(formData, "confirm") === "yes";

  const supabase = await createClient();
  const [{ data: vendor }, { data: offer }] = await Promise.all([
    supabase
      .from("vendors")
      .select("id, name, category_id")
      .eq("id", vendorId)
      .eq("wedding_id", weddingId)
      .maybeSingle(),
    supabase
      .from("vendor_offers")
      .select("id, package_name, price")
      .eq("id", parsed.data.offerId)
      .eq("vendor_id", vendorId)
      .eq("wedding_id", weddingId)
      .maybeSingle(),
  ]);
  if (!vendor || !offer) return { error: "notFound" };

  // Baca dulu semua yang diperlukan. Gagal membaca menghentikan proses, bukan dianggap kosong.
  const { data: vendorPayments, error: paymentsErr } = await supabase
    .from("payments")
    .select("id, kind, amount, due_date, status")
    .eq("wedding_id", weddingId)
    .eq("vendor_id", vendorId)
    .neq("status", "cancelled");
  if (paymentsErr) return { error: errorKey(paymentsErr) };

  let reusedItemId: string | null = null;
  let otherLinkedItem: { id: string; name: string } | null = null;
  if (parsed.data.budgetItemId === "__new__") {
    const { data: linked, error: linkedErr } = await supabase
      .from("budget_items")
      .select("id, name")
      .eq("wedding_id", weddingId)
      .eq("vendor_id", vendorId);
    if (linkedErr) return { error: errorKey(linkedErr) };
    const sameName = (linked ?? []).find((item) => item.name === parsed.data.newItemName);
    if (sameName) reusedItemId = sameName.id as string;
    else if (linked?.length) {
      otherLinkedItem = { id: linked[0].id as string, name: linked[0].name as string };
    }
  }

  const scheduleRows = parsed.data.payments.map((payment) => ({
    wedding_id: weddingId,
    vendor_id: vendorId,
    label: paymentLabel(payment.kind, vendor.name as string),
    kind: payment.kind,
    amount: payment.amount,
    due_date: payment.dueDate,
    status: "scheduled" as const,
  }));
  const plan = planVendorSchedule(
    scheduleRows,
    (vendorPayments ?? []).map((p) => ({
      id: p.id as string,
      kind: p.kind as string,
      amount: Number(p.amount),
      due_date: (p.due_date as string | null) ?? null,
      status: p.status as string,
    })),
  );

  if (plan.toCancel.length > 0 || otherLinkedItem) {
    // Konfirmasi hanya berlaku untuk isian dan dampak yang sama persis dengan yang ditampilkan.
    // Isian berubah, atau jadwal di server berubah, berarti konfirmasi diminta ulang.
    const token = createHash("sha256")
      .update(
        JSON.stringify({
          input: parsed.data,
          cancel: plan.toCancel.map((p) => p.id).sort(),
          item: otherLinkedItem?.id ?? null,
        }),
      )
      .digest("hex");
    if (!confirmed || text(formData, "confirmToken") !== token) {
      return {
        needsConfirm: {
          replaceCount: plan.toCancel.length,
          replaceTotal: plan.cancelTotal,
          ...(otherLinkedItem ? { existingItem: otherLinkedItem } : {}),
          token,
        },
      };
    }
  }

  // 1. Lepas pilihan sebelumnya pada vendor ini, lalu tandai penawaran ini terpilih.
  const { error: clearErr } = await supabase
    .from("vendor_offers")
    .update({ is_selected: false })
    .eq("wedding_id", weddingId)
    .eq("vendor_id", vendorId)
    .eq("is_selected", true);
  if (clearErr) return { error: errorKey(clearErr) };

  const { data: selected, error: selectErr } = await supabase
    .from("vendor_offers")
    .update({ is_selected: true })
    .eq("id", offer.id as string)
    .eq("vendor_id", vendorId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (selectErr) return { error: errorKey(selectErr) };
  if (!selected?.length) return { error: "forbidden" };

  // 2. Tautkan ke item anggaran (buat baru atau perbarui item yang ada).
  let targetBudgetItemId: string;
  // Pilih ulang penawaran yang sama: item anggaran yang sudah terhubung dipakai lagi.
  if (reusedItemId) {
    targetBudgetItemId = reusedItemId;
  } else if (parsed.data.budgetItemId === "__new__") {
    const { data: created, error: createErr } = await supabase
      .from("budget_items")
      .insert({
        wedding_id: weddingId,
        category_id: vendor.category_id as string,
        vendor_id: vendorId,
        name: parsed.data.newItemName,
        pricing_mode: "fixed",
        estimated_amount: Number(offer.price),
      })
      .select("id");
    if (createErr) return { error: errorKey(createErr) };
    if (!created?.length) return { error: "forbidden" };
    targetBudgetItemId = created[0].id as string;
  } else {
    const { data: existing } = await supabase
      .from("budget_items")
      .select("id, pricing_mode")
      .eq("id", parsed.data.budgetItemId)
      .eq("wedding_id", weddingId)
      .maybeSingle();
    if (!existing) return { error: "invalidInput" };

    const updatePayload: { vendor_id: string; estimated_amount?: number } = {
      vendor_id: vendorId,
    };
    if (parsed.data.updateEstimate && existing.pricing_mode === "fixed") {
      updatePayload.estimated_amount = Number(offer.price);
    }
    const { data: updated, error: updateErr } = await supabase
      .from("budget_items")
      .update(updatePayload)
      .eq("id", existing.id as string)
      .eq("wedding_id", weddingId)
      .select("id");
    if (updateErr) return { error: errorKey(updateErr) };
    if (!updated?.length) return { error: "forbidden" };
    targetBudgetItemId = updated[0].id as string;
  }

  // 3. Jadwal pembayaran. Jadwal lama yang belum dibayar dan tidak ada lagi di paket ini
  // ditandai dibatalkan (tidak dihapus); pembayaran lunas tidak disentuh.
  if (plan.toCancel.length > 0) {
    const { error: cancelErr } = await supabase
      .from("payments")
      .update({ status: "cancelled" })
      .in(
        "id",
        plan.toCancel.map((p) => p.id),
      )
      .eq("wedding_id", weddingId)
      .eq("vendor_id", vendorId)
      .eq("status", "scheduled");
    if (cancelErr) return { error: errorKey(cancelErr) };
  }
  if (plan.toInsert.length > 0) {
    const { error: payErr } = await supabase
      .from("payments")
      .insert(plan.toInsert.map((row) => ({ ...row, budget_item_id: targetBudgetItemId })));
    if (payErr) return { error: errorKey(payErr) };
  }

  revalidateVendors(weddingId, vendorId);
  revalidateBudgetAndDashboard(weddingId);
  return { saved: true };
}
