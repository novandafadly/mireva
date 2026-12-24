"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  budgetItemSchema,
  categorySchema,
  paidSchema,
  paymentSchema,
  type PaymentInput,
} from "./schema";

export type BudgetActionState = {
  error?: "invalidInput" | "forbidden" | "duplicate" | "hasPayments" | "generic";
};

const idSchema = z.uuid();
const validIds = (...ids: string[]) => ids.every((id) => idSchema.safeParse(id).success);

function budgetPath(weddingId: string): string {
  return `/app/w/${weddingId}/anggaran`;
}

function paymentsPath(weddingId: string): string {
  return `/app/w/${weddingId}/anggaran/pembayaran`;
}

function revalidate(weddingId: string) {
  revalidatePath(budgetPath(weddingId));
  revalidatePath(paymentsPath(weddingId));
  revalidatePath(`/app/w/${weddingId}/dasbor`);
}

function errorKey(error: { code?: string }): BudgetActionState["error"] {
  if (error.code === "42501") return "forbidden";
  if (error.code === "23505") return "duplicate";
  // FK dari payments: item atau kategori masih punya pembayaran.
  if (error.code === "23503") return "hasPayments";
  if (error.code === "23514") return "invalidInput";
  return "generic";
}

const text = (formData: FormData, key: string) => {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
};

/**
 * Untuk tambah dan ubah, pelanggaran FK berarti rujukannya (kategori atau item)
 * bukan milik wedding ini: itu isian tidak sah, bukan "punya pembayaran".
 */
function referenceResult(
  weddingId: string,
  response: Parameters<typeof result>[1],
): BudgetActionState {
  if (response.error?.code === "23503") return { error: "invalidInput" };
  return result(weddingId, response);
}

/** Hasil tulis: galat database, atau nol baris (disaring RLS) berarti tidak berizin. */
function result(
  weddingId: string,
  response: { data: unknown[] | null; error: { code?: string } | null },
): BudgetActionState {
  if (response.error) return { error: errorKey(response.error) };
  if (!response.data?.length) return { error: "forbidden" };
  revalidate(weddingId);
  return {};
}

// --- Kategori -------------------------------------------------------------

export async function addCategory(
  weddingId: string,
  _state: BudgetActionState,
  formData: FormData,
): Promise<BudgetActionState> {
  await requireUser(budgetPath(weddingId));
  const parsed = categorySchema.safeParse({
    name: text(formData, "name"),
    icon: text(formData, "icon"),
    items: formData.getAll("items").filter((value) => typeof value === "string"),
  });
  if (!validIds(weddingId) || !parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data: last } = await supabase
    .from("budget_categories")
    .select("sort_order")
    .eq("wedding_id", weddingId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const created = await supabase
    .from("budget_categories")
    .insert({
      wedding_id: weddingId,
      name: parsed.data.name,
      icon: parsed.data.icon,
      sort_order: ((last?.sort_order as number | undefined) ?? -1) + 1,
    })
    .select("id");
  const categoryId = created.data?.[0]?.id as string | undefined;
  if (!categoryId || parsed.data.items.length === 0) return result(weddingId, created);

  const items = await supabase.from("budget_items").insert(
    parsed.data.items.map((name, sortOrder) => ({
      wedding_id: weddingId,
      category_id: categoryId,
      name,
      sort_order: sortOrder,
    })),
  );
  // Kategori sudah ada; tampilkan juga walau usulan itemnya gagal masuk.
  revalidate(weddingId);
  return items.error ? { error: errorKey(items.error) } : {};
}

export async function renameCategory(
  weddingId: string,
  categoryId: string,
  _state: BudgetActionState,
  formData: FormData,
): Promise<BudgetActionState> {
  await requireUser(budgetPath(weddingId));
  const parsed = categorySchema.safeParse({ name: text(formData, "name") });
  if (!validIds(weddingId, categoryId) || !parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  return result(
    weddingId,
    await supabase
      .from("budget_categories")
      .update({ name: parsed.data.name })
      .eq("id", categoryId)
      .eq("wedding_id", weddingId)
      .select("id"),
  );
}

export async function deleteCategory(
  weddingId: string,
  categoryId: string,
  _state: BudgetActionState,
): Promise<BudgetActionState> {
  await requireUser(budgetPath(weddingId));
  if (!validIds(weddingId, categoryId)) return { error: "invalidInput" };

  const supabase = await createClient();
  return result(
    weddingId,
    await supabase
      .from("budget_categories")
      .delete()
      .eq("id", categoryId)
      .eq("wedding_id", weddingId)
      .select("id"),
  );
}

// --- Item -----------------------------------------------------------------

function itemFromForm(formData: FormData) {
  const parsed = budgetItemSchema.safeParse({
    name: text(formData, "name"),
    categoryId: text(formData, "categoryId"),
    pricingMode: text(formData, "pricingMode"),
    estimatedAmount: text(formData, "estimatedAmount"),
    unitPrice: text(formData, "unitPrice"),
    paxBasis: text(formData, "paxBasis"),
    paxManual: text(formData, "paxManual"),
    notes: text(formData, "notes"),
  });
  if (!parsed.success) return null;
  return {
    name: parsed.data.name,
    category_id: parsed.data.categoryId,
    pricing_mode: parsed.data.pricingMode,
    estimated_amount: parsed.data.estimatedAmount,
    unit_price: parsed.data.unitPrice,
    pax_basis: parsed.data.paxBasis,
    pax_manual: parsed.data.paxManual,
    notes: parsed.data.notes,
  };
}

export async function addBudgetItem(
  weddingId: string,
  _state: BudgetActionState,
  formData: FormData,
): Promise<BudgetActionState> {
  await requireUser(budgetPath(weddingId));
  const row = itemFromForm(formData);
  if (!validIds(weddingId) || !row) return { error: "invalidInput" };

  const supabase = await createClient();
  const { data: last } = await supabase
    .from("budget_items")
    .select("sort_order")
    .eq("wedding_id", weddingId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  return referenceResult(
    weddingId,
    await supabase
      .from("budget_items")
      .insert({
        ...row,
        wedding_id: weddingId,
        sort_order: ((last?.sort_order as number | undefined) ?? -1) + 1,
      })
      .select("id"),
  );
}

export async function updateBudgetItem(
  weddingId: string,
  itemId: string,
  _state: BudgetActionState,
  formData: FormData,
): Promise<BudgetActionState> {
  await requireUser(budgetPath(weddingId));
  const row = itemFromForm(formData);
  if (!validIds(weddingId, itemId) || !row) return { error: "invalidInput" };

  const supabase = await createClient();
  return referenceResult(
    weddingId,
    await supabase
      .from("budget_items")
      .update(row)
      .eq("id", itemId)
      .eq("wedding_id", weddingId)
      .select("id"),
  );
}

export async function deleteBudgetItem(
  weddingId: string,
  itemId: string,
  _state: BudgetActionState,
): Promise<BudgetActionState> {
  await requireUser(budgetPath(weddingId));
  if (!validIds(weddingId, itemId)) return { error: "invalidInput" };

  const supabase = await createClient();
  return result(
    weddingId,
    await supabase
      .from("budget_items")
      .delete()
      .eq("id", itemId)
      .eq("wedding_id", weddingId)
      .select("id"),
  );
}

// --- Pembayaran -----------------------------------------------------------

function paymentFromForm(formData: FormData) {
  return paymentSchema.safeParse({
    budgetItemId: text(formData, "budgetItemId"),
    paidByPartyId: text(formData, "paidByPartyId"),
    label: text(formData, "label"),
    kind: text(formData, "kind"),
    amount: text(formData, "amount"),
    dueDate: text(formData, "dueDate"),
    method: text(formData, "method"),
    notes: text(formData, "notes"),
  });
}

function paymentRow(input: PaymentInput) {
  return {
    budget_item_id: input.budgetItemId,
    paid_by_party_id: input.paidByPartyId ?? null,
    label: input.label,
    kind: input.kind,
    amount: input.amount,
    due_date: input.dueDate,
    method: input.method,
    notes: input.notes,
  };
}

export async function addPayment(
  weddingId: string,
  _state: BudgetActionState,
  formData: FormData,
): Promise<BudgetActionState> {
  await requireUser(paymentsPath(weddingId));
  const parsed = paymentFromForm(formData);
  if (!validIds(weddingId) || !parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  return referenceResult(
    weddingId,
    await supabase
      .from("payments")
      .insert({ ...paymentRow(parsed.data), wedding_id: weddingId })
      .select("id"),
  );
}

/** Mengubah rincian pembayaran. Status dan tanggal bayar diubah lewat aksi terpisah. */
export async function updatePayment(
  weddingId: string,
  paymentId: string,
  _state: BudgetActionState,
  formData: FormData,
): Promise<BudgetActionState> {
  await requireUser(paymentsPath(weddingId));
  const parsed = paymentFromForm(formData);
  if (!validIds(weddingId, paymentId) || !parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  return referenceResult(
    weddingId,
    await supabase
      .from("payments")
      .update(paymentRow(parsed.data))
      .eq("id", paymentId)
      .eq("wedding_id", weddingId)
      .select("id"),
  );
}

export async function markPaymentPaid(
  weddingId: string,
  paymentId: string,
  _state: BudgetActionState,
  formData: FormData,
): Promise<BudgetActionState> {
  await requireUser(paymentsPath(weddingId));
  const parsed = paidSchema.safeParse({
    paidAt: text(formData, "paidAt"),
    method: text(formData, "method"),
  });
  if (!validIds(weddingId, paymentId) || !parsed.success) return { error: "invalidInput" };

  const supabase = await createClient();
  return result(
    weddingId,
    await supabase
      .from("payments")
      .update({ status: "paid", paid_at: parsed.data.paidAt, method: parsed.data.method })
      .eq("id", paymentId)
      .eq("wedding_id", weddingId)
      .select("id"),
  );
}

/** Membatalkan pembayaran, atau menjadwalkannya lagi. Keduanya mengosongkan tanggal bayar. */
export async function setPaymentStatus(
  weddingId: string,
  paymentId: string,
  status: "scheduled" | "cancelled",
  _state: BudgetActionState,
): Promise<BudgetActionState> {
  await requireUser(paymentsPath(weddingId));
  if (!validIds(weddingId, paymentId) || !["scheduled", "cancelled"].includes(status)) {
    return { error: "invalidInput" };
  }

  const supabase = await createClient();
  return result(
    weddingId,
    await supabase
      .from("payments")
      .update({ status, paid_at: null })
      .eq("id", paymentId)
      .eq("wedding_id", weddingId)
      .select("id"),
  );
}

export async function deletePayment(
  weddingId: string,
  paymentId: string,
  _state: BudgetActionState,
): Promise<BudgetActionState> {
  await requireUser(paymentsPath(weddingId));
  if (!validIds(weddingId, paymentId)) return { error: "invalidInput" };

  const supabase = await createClient();
  return result(
    weddingId,
    await supabase
      .from("payments")
      .delete()
      .eq("id", paymentId)
      .eq("wedding_id", weddingId)
      .select("id"),
  );
}
