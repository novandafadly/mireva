"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/features/auth/session";
import { parseRupiah } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

const idSchema = z.uuid();

function revalidateFinance(weddingId: string) {
  revalidatePath(`/app/w/${weddingId}/anggaran/lanjutan`);
  revalidatePath(`/app/w/${weddingId}/anggaran/amplop-kado`);
  revalidatePath(`/app/w/${weddingId}/anggaran`);
}

export async function createParty(weddingId: string, formData: FormData): Promise<void> {
  await requireUser(`/app/w/${weddingId}/anggaran/lanjutan`);
  if (!idSchema.safeParse(weddingId).success) return;

  const name = String(formData.get("name") ?? "").trim();
  const role = String(formData.get("role") ?? "couple").trim();
  if (!name || name.length > 100) return;
  if (!["bride_family", "groom_family", "couple", "sponsor", "other"].includes(role)) return;

  const supabase = await createClient();
  await supabase.from("parties").insert({ wedding_id: weddingId, name, role });
  revalidateFinance(weddingId);
}

export async function createContribution(weddingId: string, formData: FormData): Promise<void> {
  await requireUser(`/app/w/${weddingId}/anggaran/lanjutan`);
  const partyId = String(formData.get("partyId") ?? "");
  const amount = parseRupiah(String(formData.get("amount") ?? ""));
  const notes = String(formData.get("notes") ?? "")
    .trim()
    .slice(0, 500);
  if (
    !idSchema.safeParse(weddingId).success ||
    !idSchema.safeParse(partyId).success ||
    !amount ||
    amount < 1
  ) {
    return;
  }

  const supabase = await createClient();
  await supabase.from("contributions").insert({
    wedding_id: weddingId,
    party_id: partyId,
    amount,
    notes,
  });
  revalidateFinance(weddingId);
}

export async function createGuestSimulation(weddingId: string, formData: FormData): Promise<void> {
  await requireUser(`/app/w/${weddingId}/anggaran/lanjutan`);
  if (!idSchema.safeParse(weddingId).success) return;

  const label = String(formData.get("label") ?? "").trim();
  const pax = Number(formData.get("simulatedPax") ?? "");
  if (!label || !Number.isSafeInteger(pax) || pax < 0 || pax > 100_000) return;

  const supabase = await createClient();
  await supabase.from("guest_simulations").insert({
    wedding_id: weddingId,
    label: label.slice(0, 100),
    simulated_pax: pax,
  });
  revalidateFinance(weddingId);
}

export async function createSavingsGoal(weddingId: string, formData: FormData): Promise<void> {
  await requireUser(`/app/w/${weddingId}/anggaran/lanjutan`);
  if (!idSchema.safeParse(weddingId).success) return;

  const title = String(formData.get("title") ?? "").trim();
  const targetAmount = parseRupiah(String(formData.get("targetAmount") ?? ""));
  const targetDate = String(formData.get("targetDate") ?? "").trim() || null;
  if (!title || !targetAmount || targetAmount < 1) return;

  const supabase = await createClient();
  await supabase.from("savings_goals").insert({
    wedding_id: weddingId,
    title: title.slice(0, 120),
    target_amount: targetAmount,
    target_date: targetDate,
  });
  revalidateFinance(weddingId);
}

export async function createSavingsDeposit(weddingId: string, formData: FormData): Promise<void> {
  await requireUser(`/app/w/${weddingId}/anggaran/lanjutan`);
  const goalId = String(formData.get("goalId") ?? "");
  const amount = parseRupiah(String(formData.get("amount") ?? ""));
  if (
    !idSchema.safeParse(weddingId).success ||
    !idSchema.safeParse(goalId).success ||
    !amount ||
    amount < 1
  ) {
    return;
  }

  const supabase = await createClient();
  await supabase.from("savings_deposits").insert({
    wedding_id: weddingId,
    goal_id: goalId,
    amount,
  });
  revalidateFinance(weddingId);
}

export async function saveBudgetItemShares(weddingId: string, formData: FormData): Promise<void> {
  await requireUser(`/app/w/${weddingId}/anggaran/lanjutan`);
  const budgetItemId = String(formData.get("budgetItemId") ?? "");
  if (!idSchema.safeParse(weddingId).success || !idSchema.safeParse(budgetItemId).success) return;

  const shares: Array<{ party_id: string; share_bps: number }> = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("pct:")) continue;
    const partyId = key.slice(4);
    if (!idSchema.safeParse(partyId).success) continue;
    const pct = Number(value);
    if (!Number.isFinite(pct) || pct <= 0) continue;
    shares.push({ party_id: partyId, share_bps: Math.round(pct * 100) });
  }

  const totalBps = shares.reduce((acc, s) => acc + s.share_bps, 0);
  if (shares.length > 0 && totalBps !== 10_000) return;

  const supabase = await createClient();
  await supabase.rpc("rpc_set_budget_item_shares", {
    p_wedding_id: weddingId,
    p_budget_item_id: budgetItemId,
    p_shares: shares,
  });
  revalidateFinance(weddingId);
}
