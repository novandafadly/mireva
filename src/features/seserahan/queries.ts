import "server-only";
import { assertOk } from "@/lib/supabase/assert-ok";
import { createClient } from "@/lib/supabase/server";
import { SESERAHAN_BUCKET, type ItemStatus, type PersonStatus } from "./schema";

export type SeserahanItem = {
  id: string;
  name: string;
  notes: string;
  quantity: number;
  estimatedAmount: number;
  status: ItemStatus;
  budgetItemId: string | null;
  photoUrl: string | null;
};

export type UniformPerson = {
  id: string;
  name: string;
  role: string;
  size: string;
  color: string;
  notes: string;
  status: PersonStatus;
};

export type BudgetOption = { id: string; name: string };

/** RLS membatasi ke anggota ber-izin `seserahan`. URL foto bertanda tangan 1 jam. */
export async function getSeserahan(weddingId: string): Promise<SeserahanItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("seserahan_items")
    .select("id, name, notes, quantity, estimated_amount, status, budget_item_id, photo_path")
    .eq("wedding_id", weddingId)
    .order("sort_order")
    .order("created_at");
  assertOk({ error }, "daftar seserahan");
  const rows = data ?? [];

  const urls = new Map<string, string>();
  const paths = rows.flatMap((row) => (row.photo_path ? [row.photo_path] : []));
  if (paths.length > 0) {
    const { data: signed } = await supabase.storage
      .from(SESERAHAN_BUCKET)
      .createSignedUrls(paths, 3600);
    for (const entry of signed ?? []) {
      if (entry.path && entry.signedUrl) urls.set(entry.path, entry.signedUrl);
    }
  }

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    notes: row.notes,
    quantity: row.quantity,
    estimatedAmount: Number(row.estimated_amount),
    status: row.status as ItemStatus,
    budgetItemId: row.budget_item_id,
    photoUrl: row.photo_path ? (urls.get(row.photo_path) ?? null) : null,
  }));
}

export async function getUniformPeople(weddingId: string): Promise<UniformPerson[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("uniform_people")
    .select("id, name, role, size, color, notes, status")
    .eq("wedding_id", weddingId)
    .order("sort_order")
    .order("created_at");
  assertOk({ error }, "daftar seragam");
  return (data ?? []).map((row) => ({
    ...row,
    notes: row.notes ?? "",
    status: row.status as PersonStatus,
  }));
}

/** Pilihan item anggaran untuk ditautkan; kosong bila pengguna tak boleh melihat anggaran (RLS). */
export async function getBudgetOptions(weddingId: string): Promise<BudgetOption[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("budget_items")
    .select("id, name")
    .eq("wedding_id", weddingId)
    .order("name");
  assertOk({ error }, "pilihan item anggaran");
  return data ?? [];
}
