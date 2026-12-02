"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/session";
import { parseRupiah } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

const idSchema = z.uuid();

function scanPath(weddingId: string): string {
  return `/app/w/${weddingId}/anggaran/pindai-struk`;
}

/**
 * Konfirmasi eksplisit oleh pengguna (D-021): hanya setelah pengguna meninjau
 * dan menekan tombol konfirmasi, usulan AI dibuat menjadi baris `public.payments`.
 */
export async function confirmReceiptScanToPayment(
  weddingId: string,
  scanId: string,
  formData: FormData,
): Promise<void> {
  await requireUser(scanPath(weddingId));
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(scanId).success) return;

  const budgetItemId = String(formData.get("budgetItemId") ?? "");
  const label = String(formData.get("label") ?? "")
    .trim()
    .slice(0, 120);
  const amount = parseRupiah(String(formData.get("amount") ?? ""));
  const paidAt =
    String(formData.get("paidAt") ?? "").trim() || new Date().toISOString().slice(0, 10);
  const method = String(formData.get("method") ?? "")
    .trim()
    .slice(0, 80);

  if (!idSchema.safeParse(budgetItemId).success || !label || !amount || amount < 1) return;

  const supabase = await createClient();
  const { data: scan } = await supabase
    .from("receipt_scans")
    .select("id, status")
    .eq("id", scanId)
    .eq("wedding_id", weddingId)
    .maybeSingle();

  if (!scan || scan.status !== "extracted") return;

  const { data: payment, error: payErr } = await supabase
    .from("payments")
    .insert({
      wedding_id: weddingId,
      budget_item_id: budgetItemId,
      label,
      kind: "installment",
      amount,
      status: "paid",
      paid_at: paidAt,
      method,
    })
    .select("id")
    .single();

  if (payErr || !payment) return;

  await supabase
    .from("receipt_scans")
    .update({ status: "confirmed", confirmed_payment_id: payment.id })
    .eq("id", scanId)
    .eq("wedding_id", weddingId);

  revalidatePath(scanPath(weddingId));
  revalidatePath(`/app/w/${weddingId}/anggaran/pembayaran`);
  revalidatePath(`/app/w/${weddingId}/anggaran`);
}

export async function discardReceiptScan(weddingId: string, scanId: string): Promise<void> {
  await requireUser(scanPath(weddingId));
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(scanId).success) return;

  const supabase = await createClient();
  await supabase
    .from("receipt_scans")
    .update({ status: "discarded" })
    .eq("id", scanId)
    .eq("wedding_id", weddingId);

  revalidatePath(scanPath(weddingId));
}
