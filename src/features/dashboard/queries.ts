import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { WeddingTimezone } from "@/lib/dates";
import type { ChecklistRow } from "./summary";
import { fetchAllResult } from "@/lib/supabase/paginate";

export type DashboardWedding = {
  dateStart: string | null;
  dateIsFinal: boolean;
  city: string;
  timezone: WeddingTimezone;
  totalBudget: number;
};

export async function getDashboardWedding(weddingId: string): Promise<DashboardWedding | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("weddings")
    .select("date_start, date_is_final, city, timezone, total_budget")
    .eq("id", weddingId)
    .maybeSingle();
  if (error) throw new Error(`Gagal memuat wedding: ${error.message}`);
  if (!data) return null;
  return {
    dateStart: (data.date_start as string | null) ?? null,
    dateIsFinal: data.date_is_final as boolean,
    city: (data.city as string | null) ?? "",
    timezone: data.timezone as WeddingTimezone,
    totalBudget: Number(data.total_budget),
  };
}

/** Kosong bila pengguna tidak punya izin modul planning (RLS menyaring). */
export async function listChecklistRows(weddingId: string): Promise<ChecklistRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("checklist_items")
    .select("id, title, status, due_date")
    .eq("wedding_id", weddingId);
  if (error) throw new Error(`Gagal memuat checklist: ${error.message}`);
  return (data ?? []).map((row) => ({
    id: row.id as string,
    title: row.title as string,
    status: row.status as ChecklistRow["status"],
    dueDate: (row.due_date as string | null) ?? null,
  }));
}

export type RsvpSummary = {
  totalGuests: number;
  attendingGuests: number;
  attendingPax: number;
  declinedGuests: number;
  pendingGuests: number;
};

/** Ringkasan RSVP tamu untuk kartu dasbor (RLS menyaring izin guests:view). */
export async function getRsvpSummary(weddingId: string): Promise<RsvpSummary> {
  const supabase = await createClient();
  const [guestsRes, rsvpsRes] = await Promise.all([
    fetchAllResult((from, to) =>
      supabase.from("guests").select("id").eq("wedding_id", weddingId).order("id").range(from, to),
    ),
    fetchAllResult((from, to) =>
      supabase
        .from("rsvps")
        .select("guest_id, status, pax_count")
        .eq("wedding_id", weddingId)
        .order("id")
        .range(from, to),
    ),
  ]);
  const failed = guestsRes.error ?? rsvpsRes.error;
  if (failed) throw new Error(`Gagal memuat ringkasan RSVP: ${failed.message}`);

  const totalGuests = (guestsRes.data ?? []).length;
  const attendingByGuest = new Map<string, number>();
  const respondedGuests = new Set<string>();

  for (const row of rsvpsRes.data ?? []) {
    const guestId = row.guest_id as string;
    respondedGuests.add(guestId);
    if (row.status === "attending") {
      const pax = Number(row.pax_count);
      const prev = attendingByGuest.get(guestId) ?? 0;
      if (pax > prev) attendingByGuest.set(guestId, pax);
    }
  }

  let attendingPax = 0;
  for (const pax of attendingByGuest.values()) attendingPax += pax;
  const attendingGuests = attendingByGuest.size;
  const declinedGuests = Math.max(0, respondedGuests.size - attendingGuests);
  const pendingGuests = Math.max(0, totalGuests - respondedGuests.size);

  return { totalGuests, attendingGuests, attendingPax, declinedGuests, pendingGuests };
}
