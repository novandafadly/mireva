import { NextResponse } from "next/server";
import { z } from "zod";
import { getUser } from "@/features/auth/session";
import { canView } from "@/features/members/access";
import { sanitizeSearchQuery, type LiveSearchResult } from "@/features/weddings/command-helpers";
import { getWeddingContext } from "@/features/weddings/queries";
import { formatRupiah } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

const NO_STORE = { "Cache-Control": "private, no-store" };
const uuidSchema = z.uuid();

const CHECKLIST_STATUS_LABELS: Record<string, string> = {
  todo: "Belum mulai",
  in_progress: "Dikerjakan",
  done: "Selesai",
};

const VENDOR_STATUS_LABELS: Record<string, string> = {
  survey: "Survei",
  negotiation: "Negosiasi",
  dp: "DP",
  paid: "Lunas",
  cancelled: "Batal",
};

/**
 * Pencarian lintas modul ruang kerja (⌘K): memakai sesi RLS pengguna (`createClient`)
 * dan hanya mengkueri modul yang diizinkan oleh `canView(context, module)`.
 */
export async function GET(
  request: Request,
  contextParams: { params: Promise<{ weddingId: string }> },
) {
  const { weddingId } = await contextParams.params;
  if (!uuidSchema.safeParse(weddingId).success) {
    return NextResponse.json({ results: [] }, { status: 400, headers: NO_STORE });
  }

  const user = await getUser();
  if (!user) {
    return NextResponse.json({ results: [] }, { status: 401, headers: NO_STORE });
  }

  const weddingContext = await getWeddingContext(weddingId, user.id);
  if (!weddingContext) {
    return NextResponse.json({ results: [] }, { status: 404, headers: NO_STORE });
  }

  const { searchParams } = new URL(request.url);
  const query = sanitizeSearchQuery(searchParams.get("q") ?? "");
  if (query.length < 2) {
    return NextResponse.json({ results: [] }, { status: 200, headers: NO_STORE });
  }

  const supabase = await createClient();
  const pattern = `%${query}%`;
  const base = `/app/w/${weddingId}`;

  const [guestsRes, vendorsRes, checklistRes, budgetRes] = await Promise.all([
    canView(weddingContext, "guests")
      ? supabase
          .from("guests")
          .select("id, name, phone_normalized")
          .eq("wedding_id", weddingId)
          .ilike("name", pattern)
          .order("name_normalized", { ascending: true })
          .limit(5)
      : Promise.resolve({
          data: [] as { id: string; name: string; phone_normalized: string | null }[],
        }),
    canView(weddingContext, "vendors")
      ? supabase
          .from("vendors")
          .select("id, name, status")
          .eq("wedding_id", weddingId)
          .ilike("name", pattern)
          .order("name", { ascending: true })
          .limit(5)
      : Promise.resolve({ data: [] as { id: string; name: string; status: string }[] }),
    canView(weddingContext, "planning")
      ? supabase
          .from("checklist_items")
          .select("id, title, stage, status")
          .eq("wedding_id", weddingId)
          .ilike("title", pattern)
          .order("due_date", { ascending: true })
          .limit(5)
      : Promise.resolve({
          data: [] as { id: string; title: string; stage: string; status: string }[],
        }),
    canView(weddingContext, "budget")
      ? supabase
          .from("budget_items")
          .select("id, name, estimated_amount")
          .eq("wedding_id", weddingId)
          .ilike("name", pattern)
          .order("name", { ascending: true })
          .limit(5)
      : Promise.resolve({ data: [] as { id: string; name: string; estimated_amount: number }[] }),
  ]);

  const results: LiveSearchResult[] = [];

  for (const row of guestsRes.data ?? []) {
    results.push({
      id: `guest:${row.id}`,
      href: `${base}/tamu?q=${encodeURIComponent(row.name)}`,
      label: row.name,
      subtitle: row.phone_normalized ?? "Tanpa nomor HP",
      group: "Tamu",
    });
  }

  for (const row of vendorsRes.data ?? []) {
    results.push({
      id: `vendor:${row.id}`,
      href: `${base}/vendor/${row.id}`,
      label: row.name,
      subtitle: VENDOR_STATUS_LABELS[row.status] ?? row.status,
      group: "Vendor",
    });
  }

  for (const row of checklistRes.data ?? []) {
    results.push({
      id: `checklist:${row.id}`,
      href: `${base}/checklist`,
      label: row.title,
      subtitle: [row.stage, CHECKLIST_STATUS_LABELS[row.status] ?? row.status]
        .filter(Boolean)
        .join(" · "),
      group: "Checklist",
    });
  }

  for (const row of budgetRes.data ?? []) {
    results.push({
      id: `budget:${row.id}`,
      href: `${base}/anggaran`,
      label: row.name,
      subtitle: typeof row.estimated_amount === "number" ? formatRupiah(row.estimated_amount) : "",
      group: "Anggaran",
    });
  }

  return NextResponse.json({ results }, { status: 200, headers: NO_STORE });
}
