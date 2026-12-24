"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/session";
import { isCalendarDate } from "@/lib/dates";
import { parseRupiah } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

export type FinanceActionState = {
  ok?: boolean;
  error?: string;
  message?: string;
};

const idSchema = z.uuid();
const PARTY_ROLES = ["bride_family", "groom_family", "couple", "sponsor", "other"] as const;
const GIFT_KINDS = ["envelope_cash", "envelope_digital", "gift_item"] as const;

function revalidateFinance(weddingId: string) {
  revalidatePath(`/app/w/${weddingId}/anggaran/lanjutan`);
  revalidatePath(`/app/w/${weddingId}/anggaran/amplop-kado`);
  revalidatePath(`/app/w/${weddingId}/anggaran`);
  revalidatePath(`/app/w/${weddingId}/anggaran/pembayaran`);
}

function dbErrorMessage(error: { code?: string; message?: string }): string {
  if (error.code === "42501") return "Kamu nggak punya izin untuk mengubah data ini.";
  if (error.code === "23505") return "Data serupa sudah tercatat.";
  if (error.code === "23514" || error.code === "23503" || error.code === "22023") {
    return "Periksa kembali isian kamu.";
  }
  return "Gagal menyimpan perubahan. Coba lagi.";
}

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

// --- Pihak Patungan --------------------------------------------------------

export async function createParty(
  weddingId: string,
  _prev: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  await requireUser(`/app/w/${weddingId}/anggaran/lanjutan`);
  if (!idSchema.safeParse(weddingId).success) return { error: "Wedding tidak valid." };

  const name = text(formData, "name");
  const role = text(formData, "role") || "couple";
  if (!name || name.length > 100) return { error: "Nama pihak wajib diisi (1–100 karakter)." };
  if (!PARTY_ROLES.includes(role as (typeof PARTY_ROLES)[number])) {
    return { error: "Peran pihak tidak valid." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("parties").insert({ wedding_id: weddingId, name, role });
  if (error) return { error: dbErrorMessage(error) };
  revalidateFinance(weddingId);
  return { ok: true, message: "Pihak berhasil ditambahkan." };
}

export async function updateParty(
  weddingId: string,
  partyId: string,
  _prev: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  await requireUser(`/app/w/${weddingId}/anggaran/lanjutan`);
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(partyId).success) {
    return { error: "Data pihak tidak valid." };
  }
  const name = text(formData, "name");
  const role = text(formData, "role") || "couple";
  if (!name || name.length > 100) return { error: "Nama pihak wajib diisi (1–100 karakter)." };
  if (!PARTY_ROLES.includes(role as (typeof PARTY_ROLES)[number])) {
    return { error: "Peran pihak tidak valid." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("parties")
    .update({ name, role })
    .eq("id", partyId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: dbErrorMessage(error) };
  if (!data?.length) return { error: "Kamu nggak punya izin untuk mengubah pihak ini." };
  revalidateFinance(weddingId);
  return { ok: true, message: "Perubahan pihak disimpan." };
}

export async function deleteParty(weddingId: string, partyId: string): Promise<FinanceActionState> {
  await requireUser(`/app/w/${weddingId}/anggaran/lanjutan`);
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(partyId).success) {
    return { error: "Data pihak tidak valid." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("parties")
    .delete()
    .eq("id", partyId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: dbErrorMessage(error) };
  if (!data?.length) return { error: "Kamu nggak punya izin untuk menghapus pihak ini." };
  revalidateFinance(weddingId);
  return { ok: true, message: "Pihak dihapus." };
}

// --- Kontribusi ------------------------------------------------------------

export async function createContribution(
  weddingId: string,
  _prev: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  await requireUser(`/app/w/${weddingId}/anggaran/lanjutan`);
  const partyId = text(formData, "partyId");
  const amount = parseRupiah(text(formData, "amount"));
  const notes = text(formData, "notes").slice(0, 500);
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(partyId).success) {
    return { error: "Pilih pihak penyumbang yang valid." };
  }
  if (!amount || amount < 1) return { error: "Nominal kontribusi wajib lebih dari Rp0." };

  const supabase = await createClient();
  const { error } = await supabase.from("contributions").insert({
    wedding_id: weddingId,
    party_id: partyId,
    amount,
    notes,
  });
  if (error) return { error: dbErrorMessage(error) };
  revalidateFinance(weddingId);
  return { ok: true, message: "Kontribusi dicatat." };
}

export async function updateContribution(
  weddingId: string,
  contributionId: string,
  _prev: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  await requireUser(`/app/w/${weddingId}/anggaran/lanjutan`);
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(contributionId).success) {
    return { error: "Data kontribusi tidak valid." };
  }
  const amount = parseRupiah(text(formData, "amount"));
  const notes = text(formData, "notes").slice(0, 500);
  if (!amount || amount < 1) return { error: "Nominal kontribusi wajib lebih dari Rp0." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("contributions")
    .update({ amount, notes })
    .eq("id", contributionId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: dbErrorMessage(error) };
  if (!data?.length) return { error: "Kamu nggak punya izin untuk mengubah kontribusi ini." };
  revalidateFinance(weddingId);
  return { ok: true, message: "Kontribusi diperbarui." };
}

export async function deleteContribution(
  weddingId: string,
  contributionId: string,
): Promise<FinanceActionState> {
  await requireUser(`/app/w/${weddingId}/anggaran/lanjutan`);
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(contributionId).success) {
    return { error: "Data kontribusi tidak valid." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("contributions")
    .delete()
    .eq("id", contributionId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: dbErrorMessage(error) };
  if (!data?.length) return { error: "Kamu nggak punya izin untuk menghapus kontribusi ini." };
  revalidateFinance(weddingId);
  return { ok: true, message: "Kontribusi dihapus." };
}

// --- Simulasi Tamu ---------------------------------------------------------

export async function createGuestSimulation(
  weddingId: string,
  _prev: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  await requireUser(`/app/w/${weddingId}/anggaran/lanjutan`);
  if (!idSchema.safeParse(weddingId).success) return { error: "Wedding tidak valid." };

  const label = text(formData, "label");
  const pax = Number(text(formData, "simulatedPax"));
  if (!label || label.length > 100) return { error: "Nama skenario wajib diisi." };
  if (!Number.isSafeInteger(pax) || pax < 0 || pax > 100_000) {
    return { error: "Jumlah pax harus berupa angka bulat 0–100.000." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("guest_simulations").insert({
    wedding_id: weddingId,
    label,
    simulated_pax: pax,
  });
  if (error) return { error: dbErrorMessage(error) };
  revalidateFinance(weddingId);
  return { ok: true, message: "Skenario simulasi disimpan." };
}

export async function updateGuestSimulation(
  weddingId: string,
  simId: string,
  _prev: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  await requireUser(`/app/w/${weddingId}/anggaran/lanjutan`);
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(simId).success) {
    return { error: "Data simulasi tidak valid." };
  }
  const label = text(formData, "label");
  const pax = Number(text(formData, "simulatedPax"));
  if (!label || label.length > 100) return { error: "Nama skenario wajib diisi." };
  if (!Number.isSafeInteger(pax) || pax < 0 || pax > 100_000) {
    return { error: "Jumlah pax harus berupa angka bulat 0–100.000." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("guest_simulations")
    .update({ label, simulated_pax: pax })
    .eq("id", simId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: dbErrorMessage(error) };
  if (!data?.length) return { error: "Kamu nggak punya izin untuk mengubah simulasi ini." };
  revalidateFinance(weddingId);
  return { ok: true, message: "Simulasi diperbarui." };
}

export async function deleteGuestSimulation(
  weddingId: string,
  simId: string,
): Promise<FinanceActionState> {
  await requireUser(`/app/w/${weddingId}/anggaran/lanjutan`);
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(simId).success) {
    return { error: "Data simulasi tidak valid." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("guest_simulations")
    .delete()
    .eq("id", simId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: dbErrorMessage(error) };
  if (!data?.length) return { error: "Kamu nggak punya izin untuk menghapus simulasi ini." };
  revalidateFinance(weddingId);
  return { ok: true, message: "Simulasi dihapus." };
}

// --- Target Tabungan & Setoran ---------------------------------------------

export async function createSavingsGoal(
  weddingId: string,
  _prev: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  await requireUser(`/app/w/${weddingId}/anggaran/lanjutan`);
  if (!idSchema.safeParse(weddingId).success) return { error: "Wedding tidak valid." };

  const title = text(formData, "title");
  const targetAmount = parseRupiah(text(formData, "targetAmount"));
  const targetDateRaw = text(formData, "targetDate");
  const targetDate = targetDateRaw ? targetDateRaw : null;
  if (!title || title.length > 120) return { error: "Nama target wajib diisi." };
  if (!targetAmount || targetAmount < 1) return { error: "Target dana wajib lebih dari Rp0." };
  if (targetDate && !isCalendarDate(targetDate)) return { error: "Tanggal target tidak valid." };

  const supabase = await createClient();
  const { error } = await supabase.from("savings_goals").insert({
    wedding_id: weddingId,
    title,
    target_amount: targetAmount,
    target_date: targetDate,
  });
  if (error) return { error: dbErrorMessage(error) };
  revalidateFinance(weddingId);
  return { ok: true, message: "Target tabungan ditambahkan." };
}

export async function updateSavingsGoal(
  weddingId: string,
  goalId: string,
  _prev: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  await requireUser(`/app/w/${weddingId}/anggaran/lanjutan`);
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(goalId).success) {
    return { error: "Target tabungan tidak valid." };
  }
  const title = text(formData, "title");
  const targetAmount = parseRupiah(text(formData, "targetAmount"));
  const targetDateRaw = text(formData, "targetDate");
  const targetDate = targetDateRaw ? targetDateRaw : null;
  if (!title || title.length > 120) return { error: "Nama target wajib diisi." };
  if (!targetAmount || targetAmount < 1) return { error: "Target dana wajib lebih dari Rp0." };
  if (targetDate && !isCalendarDate(targetDate)) return { error: "Tanggal target tidak valid." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("savings_goals")
    .update({ title, target_amount: targetAmount, target_date: targetDate })
    .eq("id", goalId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: dbErrorMessage(error) };
  if (!data?.length) return { error: "Kamu nggak punya izin untuk mengubah target ini." };
  revalidateFinance(weddingId);
  return { ok: true, message: "Target tabungan diperbarui." };
}

export async function deleteSavingsGoal(
  weddingId: string,
  goalId: string,
): Promise<FinanceActionState> {
  await requireUser(`/app/w/${weddingId}/anggaran/lanjutan`);
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(goalId).success) {
    return { error: "Target tabungan tidak valid." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("savings_goals")
    .delete()
    .eq("id", goalId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: dbErrorMessage(error) };
  if (!data?.length) return { error: "Kamu nggak punya izin untuk menghapus target ini." };
  revalidateFinance(weddingId);
  return { ok: true, message: "Target tabungan dihapus." };
}

export async function createSavingsDeposit(
  weddingId: string,
  _prev: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  await requireUser(`/app/w/${weddingId}/anggaran/lanjutan`);
  const goalId = text(formData, "goalId");
  const amount = parseRupiah(text(formData, "amount"));
  const notes = text(formData, "notes").slice(0, 500);
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(goalId).success) {
    return { error: "Target tabungan tidak valid." };
  }
  if (!amount || amount < 1) return { error: "Nominal setoran wajib lebih dari Rp0." };

  const supabase = await createClient();
  const { error } = await supabase.from("savings_deposits").insert({
    wedding_id: weddingId,
    goal_id: goalId,
    amount,
    notes,
  });
  if (error) return { error: dbErrorMessage(error) };
  revalidateFinance(weddingId);
  return { ok: true, message: "Setoran dicatat." };
}

export async function deleteSavingsDeposit(
  weddingId: string,
  depositId: string,
): Promise<FinanceActionState> {
  await requireUser(`/app/w/${weddingId}/anggaran/lanjutan`);
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(depositId).success) {
    return { error: "Data setoran tidak valid." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("savings_deposits")
    .delete()
    .eq("id", depositId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: dbErrorMessage(error) };
  if (!data?.length) return { error: "Kamu nggak punya izin untuk menghapus setoran ini." };
  revalidateFinance(weddingId);
  return { ok: true, message: "Setoran dihapus." };
}

// --- Pembagian Porsi Item (100% / 10.000 bps) ------------------------------

export async function saveBudgetItemShares(
  weddingId: string,
  _prev: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  await requireUser(`/app/w/${weddingId}/anggaran/lanjutan`);
  const budgetItemId = text(formData, "budgetItemId");
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(budgetItemId).success) {
    return { error: "Item anggaran tidak valid." };
  }

  const shares: Array<{ party_id: string; share_bps: number }> = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("pct:")) continue;
    const partyId = key.slice(4);
    if (!idSchema.safeParse(partyId).success) continue;
    const pct = Number(value);
    if (!Number.isFinite(pct) || pct < 0) {
      return { error: "Persentase tiap pihak tidak boleh negatif." };
    }
    if (pct === 0) continue;
    shares.push({ party_id: partyId, share_bps: Math.round(pct * 100) });
  }

  const totalBps = shares.reduce((acc, s) => acc + s.share_bps, 0);
  if (shares.length > 0 && totalBps !== 10_000) {
    const totalPct = (totalBps / 100).toFixed(2).replace(/\.00$/, "");
    return { error: `Total pembagian saat ini ${totalPct}%. Wajib tepat 100%.` };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("rpc_set_budget_item_shares", {
    p_wedding_id: weddingId,
    p_budget_item_id: budgetItemId,
    p_shares: shares,
  });
  if (error) return { error: dbErrorMessage(error) };
  revalidateFinance(weddingId);
  return { ok: true, message: "Pembagian porsi item disimpan." };
}

// --- Amplop & Kado Manual CRUD --------------------------------------------

export async function createGift(
  weddingId: string,
  _prev: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  await requireUser(`/app/w/${weddingId}/anggaran/amplop-kado`);
  if (!idSchema.safeParse(weddingId).success) return { error: "Wedding tidak valid." };

  const kind = text(formData, "kind");
  const label = text(formData, "label").slice(0, 120);
  const description = text(formData, "description").slice(0, 500);
  const rawGuestId = text(formData, "guestId");
  const guestId = rawGuestId && idSchema.safeParse(rawGuestId).success ? rawGuestId : null;
  const rawAmount = text(formData, "amount");
  const amount = rawAmount ? parseRupiah(rawAmount) : null;

  if (!GIFT_KINDS.includes(kind as (typeof GIFT_KINDS)[number])) {
    return { error: "Jenis amplop/kado tidak valid." };
  }
  if (!label) return { error: "Nama pengirim atau label wajib diisi." };
  if (rawAmount && (amount === null || amount < 0)) {
    return { error: "Nominal amplop tidak valid." };
  }
  if (kind !== "gift_item" && amount === null) {
    return { error: "Nominal wajib diisi untuk amplop tunai/digital." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("gifts").insert({
    wedding_id: weddingId,
    guest_id: guestId,
    kind,
    amount,
    label,
    description,
    source: "manual",
  });
  if (error) return { error: dbErrorMessage(error) };
  revalidateFinance(weddingId);
  return { ok: true, message: "Amplop / kado dicatat." };
}

export async function updateGift(
  weddingId: string,
  giftId: string,
  _prev: FinanceActionState,
  formData: FormData,
): Promise<FinanceActionState> {
  await requireUser(`/app/w/${weddingId}/anggaran/amplop-kado`);
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(giftId).success) {
    return { error: "Data amplop/kado tidak valid." };
  }

  const kind = text(formData, "kind");
  const label = text(formData, "label").slice(0, 120);
  const description = text(formData, "description").slice(0, 500);
  const rawGuestId = text(formData, "guestId");
  const guestId = rawGuestId && idSchema.safeParse(rawGuestId).success ? rawGuestId : null;
  const rawAmount = text(formData, "amount");
  const amount = rawAmount ? parseRupiah(rawAmount) : null;

  if (!GIFT_KINDS.includes(kind as (typeof GIFT_KINDS)[number])) {
    return { error: "Jenis amplop/kado tidak valid." };
  }
  if (!label) return { error: "Nama pengirim atau label wajib diisi." };
  if (rawAmount && (amount === null || amount < 0)) {
    return { error: "Nominal amplop tidak valid." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("gifts")
    .update({ kind, label, description, guest_id: guestId, amount })
    .eq("id", giftId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: dbErrorMessage(error) };
  if (!data?.length) return { error: "Kamu nggak punya izin untuk mengubah catatan ini." };
  revalidateFinance(weddingId);
  return { ok: true, message: "Catatan amplop/kado diperbarui." };
}

export async function deleteGift(weddingId: string, giftId: string): Promise<FinanceActionState> {
  await requireUser(`/app/w/${weddingId}/anggaran/amplop-kado`);
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(giftId).success) {
    return { error: "Data amplop/kado tidak valid." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("gifts")
    .delete()
    .eq("id", giftId)
    .eq("wedding_id", weddingId)
    .select("id");
  if (error) return { error: dbErrorMessage(error) };
  if (!data?.length) return { error: "Kamu nggak punya izin untuk menghapus catatan ini." };
  revalidateFinance(weddingId);
  return { ok: true, message: "Catatan dihapus." };
}
