import { NextResponse } from "next/server";
import { z } from "zod";
import { itemEstimate, type BudgetItemRow } from "@/features/budget/calc";
import { computeGiftRecap } from "@/features/finance/calc";
import { canView } from "@/features/members/access";
import { buildFinalReportPdf, type FinalReport } from "@/features/weddings/final-report";
import { getWeddingContext } from "@/features/weddings/queries";
import { createClient } from "@/lib/supabase/server";
import { fetchAllResult } from "@/lib/supabase/paginate";

const idSchema = z.uuid();
const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET(_request: Request, context: { params: Promise<{ weddingId: string }> }) {
  const { weddingId } = await context.params;
  if (!idSchema.safeParse(weddingId).success) {
    return NextResponse.json({ error: "invalid_wedding_id" }, { status: 400, headers: NO_STORE });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }

  const access = await getWeddingContext(weddingId, user.id);
  if (!access) {
    return NextResponse.json({ error: "forbidden" }, { status: 403, headers: NO_STORE });
  }

  const { data: wedding } = await supabase
    .from("weddings")
    .select("display_name, date_start, guest_estimate")
    .eq("id", weddingId)
    .maybeSingle();
  if (!wedding) {
    return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
  }

  const count = async (
    table: "guests" | "checklist_items" | "album_photos" | "thank_you_messages",
    filter?: [string, string],
  ) => {
    let query = supabase
      .from(table)
      .select("id", { count: "exact", head: true })
      .eq("wedding_id", weddingId);
    if (filter) query = query.eq(filter[0], filter[1]);
    const { count: n } = await query;
    return n ?? 0;
  };

  const report: FinalReport = {
    weddingName: wedding.display_name,
    dateLabel: wedding.date_start ?? "Belum ditetapkan",
    generatedAt: new Date().toISOString(),
    guests: null,
    budget: null,
    checklist: null,
    album: null,
    thankYou: null,
  };

  let attendingPaxForBudget = 0;

  if (canView(access, "guests")) {
    const [totalGuests, rsvps, checkins] = await Promise.all([
      count("guests"),
      fetchAllResult((from, to) =>
        supabase
          .from("rsvps")
          .select("guest_id, pax_count")
          .eq("wedding_id", weddingId)
          .eq("status", "attending")
          .order("id")
          .range(from, to),
      ),
      fetchAllResult((from, to) =>
        supabase
          .from("checkins")
          .select("guest_id, pax_actual")
          .eq("wedding_id", weddingId)
          .is("voided_at", null)
          .order("id")
          .range(from, to),
      ),
    ]);
    attendingPaxForBudget = maxPerGuest(rsvps.data ?? [], "pax_count");
    report.guests = {
      totalGuests,
      attendingPax: attendingPaxForBudget,
      checkedInPax: maxPerGuest(checkins.data ?? [], "pax_actual"),
    };
  }

  if (canView(access, "budget")) {
    const [items, payments, gifts] = await Promise.all([
      supabase
        .from("budget_items")
        .select(
          "id, category_id, name, pricing_mode, estimated_amount, unit_price, pax_basis, pax_manual",
        )
        .eq("wedding_id", weddingId),
      supabase.from("payments").select("amount, status").eq("wedding_id", weddingId),
      supabase.from("gifts").select("id, kind, amount, label, source").eq("wedding_id", weddingId),
    ]);
    const guestEstimate = Number(wedding.guest_estimate ?? 0);
    const totalEstimate = (items.data ?? []).reduce((sum, r) => {
      const row: BudgetItemRow = {
        id: r.id,
        categoryId: r.category_id,
        name: r.name,
        pricingMode: r.pricing_mode as BudgetItemRow["pricingMode"],
        estimatedAmount: Number(r.estimated_amount),
        unitPrice: r.unit_price == null ? null : Number(r.unit_price),
        paxBasis: (r.pax_basis as BudgetItemRow["paxBasis"]) ?? null,
        paxManual: r.pax_manual == null ? null : Number(r.pax_manual),
      };
      return sum + itemEstimate(row, guestEstimate, attendingPaxForBudget);
    }, 0);
    const totalPaid = (payments.data ?? [])
      .filter((p) => p.status === "paid")
      .reduce((sum, p) => sum + p.amount, 0);
    const recap = computeGiftRecap(
      (gifts.data ?? []).map((g) => ({
        id: g.id,
        kind: g.kind as "envelope_cash" | "envelope_digital" | "gift_item",
        amount: g.amount,
        label: g.label,
        source: g.source as "checkin" | "manual" | "registry",
      })),
      totalPaid,
    );
    report.budget = { totalEstimate, totalPaid, monetaryGifts: recap.totalMonetaryGifts };
  }

  if (canView(access, "planning")) {
    const { data } = await supabase
      .from("checklist_items")
      .select("status")
      .eq("wedding_id", weddingId);
    const rows = data ?? [];
    report.checklist = {
      total: rows.length,
      done: rows.filter((r) => r.status === "done").length,
      skipped: rows.filter((r) => r.status === "skipped").length,
    };
  }

  if (canView(access, "album")) {
    const [approved, pending, thankTotal, thankSent] = await Promise.all([
      count("album_photos", ["status", "approved"]),
      count("album_photos", ["status", "pending"]),
      count("thank_you_messages"),
      supabase
        .from("thank_you_messages")
        .select("id", { count: "exact", head: true })
        .eq("wedding_id", weddingId)
        .not("sent_at", "is", null),
    ]);
    report.album = { approved, pending };
    report.thankYou = { total: thankTotal, sent: thankSent.count ?? 0 };
  }

  const bytes = await buildFinalReportPdf(report);
  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="laporan-akhir.pdf"',
      ...NO_STORE,
    },
  });
}

/** Max per guest across sessions, then summed (same rule as the finance report). */
function maxPerGuest<T extends { guest_id: string }>(rows: readonly T[], key: keyof T): number {
  const byGuest = new Map<string, number>();
  for (const row of rows) {
    const value = Number(row[key]);
    byGuest.set(row.guest_id, Math.max(byGuest.get(row.guest_id) ?? 0, value));
  }
  return [...byGuest.values()].reduce((a, b) => a + b, 0);
}
