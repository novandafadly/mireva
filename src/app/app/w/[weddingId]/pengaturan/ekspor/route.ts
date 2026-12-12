import { after, NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { createClient } from "@/lib/supabase/server";
import {
  buildWeddingExportBundle,
  formatWeddingExportCsv,
  type ExportRecord,
} from "@/features/weddings/export";

const idSchema = z.uuid();

function slugifyFileName(name: string): string {
  const clean = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return clean || "wedding";
}

export async function GET(request: Request, context: { params: Promise<{ weddingId: string }> }) {
  const { weddingId } = await context.params;
  if (!idSchema.safeParse(weddingId).success) {
    return NextResponse.json(
      { error: "invalid_wedding_id" },
      { status: 400, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const url = new URL(request.url);
  const format = url.searchParams.get("format") === "csv" ? "csv" : "json";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: "unauthorized" },
      { status: 401, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const { data: membership } = await supabase
    .from("wedding_members")
    .select("role")
    .eq("wedding_id", weddingId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership || membership.role !== "owner") {
    return NextResponse.json(
      { error: "forbidden" },
      { status: 403, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const { data: wedding } = await supabase
    .from("weddings")
    .select(
      "id, display_name, partner_a_name, partner_b_name, ceremony_type, customs, date_start, date_end, date_is_final, city, timezone, guest_estimate, guest_quota_bride, guest_quota_groom, total_budget, plan, status, archived_at, created_at, updated_at",
    )
    .eq("id", weddingId)
    .maybeSingle();

  if (!wedding) {
    return NextResponse.json(
      { error: "not_found" },
      { status: 404, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  // Batching per fase agar tidak membanjiri pool koneksi DB dalam satu request.
  const [
    members,
    sessions,
    checklistItems,
    rundownItems,
    budgetCategories,
    budgetItems,
    payments,
    vendors,
    vendorOffers,
    guestGroups,
    guests,
    guestSessions,
    invitations,
    rsvps,
    guestMessages,
    checkins,
    gifts,
    attachments,
  ] = await Promise.all([
    supabase
      .from("wedding_members")
      .select("id, user_id, role, permissions, display_name, created_at")
      .eq("wedding_id", weddingId),
    supabase.from("event_sessions").select("*").eq("wedding_id", weddingId),
    supabase.from("checklist_items").select("*").eq("wedding_id", weddingId),
    supabase.from("rundown_items").select("*").eq("wedding_id", weddingId),
    supabase.from("budget_categories").select("*").eq("wedding_id", weddingId),
    supabase.from("budget_items").select("*").eq("wedding_id", weddingId),
    supabase.from("payments").select("*").eq("wedding_id", weddingId),
    supabase.from("vendors").select("*").eq("wedding_id", weddingId),
    supabase.from("vendor_offers").select("*").eq("wedding_id", weddingId),
    supabase.from("guest_groups").select("*").eq("wedding_id", weddingId),
    supabase
      .from("guests")
      .select(
        "id, wedding_id, group_id, name, phone, category, side, pax_quota, notes, source, sent_at, opened_at, created_at, updated_at",
      )
      .eq("wedding_id", weddingId),
    supabase.from("guest_sessions").select("*").eq("wedding_id", weddingId),
    supabase.from("invitations").select("*").eq("wedding_id", weddingId),
    supabase.from("rsvps").select("*").eq("wedding_id", weddingId),
    supabase.from("guest_messages").select("*").eq("wedding_id", weddingId),
    supabase.from("checkins").select("*").eq("wedding_id", weddingId),
    supabase.from("gifts").select("*").eq("wedding_id", weddingId),
    supabase
      .from("attachments")
      .select("id, entity_type, entity_id, file_name, mime_type, size_bytes, created_at")
      .eq("wedding_id", weddingId),
  ]);

  const [
    notifications,
    registryItems,
    registryClaims,
    parties,
    budgetItemShares,
    contributions,
    guestSimulations,
    savingsGoals,
    savingsDeposits,
    receiptScans,
  ] = await Promise.all([
    supabase
      .from("notifications")
      .select(
        "id, wedding_id, user_id, kind, channel, title, body, status, sent_at, read_at, created_at",
      )
      .eq("wedding_id", weddingId),
    supabase
      .from("registry_items")
      .select(
        "id, wedding_id, title, description, external_url, mode, target_amount, is_active, sort_order, created_at, updated_at",
      )
      .eq("wedding_id", weddingId),
    supabase.from("registry_claims").select("*").eq("wedding_id", weddingId),
    supabase.from("parties").select("*").eq("wedding_id", weddingId),
    supabase.from("budget_item_shares").select("*").eq("wedding_id", weddingId),
    supabase.from("contributions").select("*").eq("wedding_id", weddingId),
    supabase.from("guest_simulations").select("*").eq("wedding_id", weddingId),
    supabase.from("savings_goals").select("*").eq("wedding_id", weddingId),
    supabase.from("savings_deposits").select("*").eq("wedding_id", weddingId),
    supabase.from("receipt_scans").select("*").eq("wedding_id", weddingId),
  ]);

  const [
    orders,
    addons,
    moodboards,
    moodboardImages,
    seserahanItems,
    uniformPeople,
    albumPhotos,
    thankYouMessages,
    aiThreads,
    aiMessages,
    aiActions,
  ] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id, wedding_id, user_id, kind, plan_key, addon_key, quantity, amount_idr, provider, provider_order_id, status, paid_at, refunded_at, created_at, updated_at",
      )
      .eq("wedding_id", weddingId),
    supabase.from("addons").select("*").eq("wedding_id", weddingId),
    supabase.from("moodboards").select("*").eq("wedding_id", weddingId),
    supabase
      .from("moodboard_images")
      .select("id, wedding_id, moodboard_id, caption, palette, sort_order, created_at")
      .eq("wedding_id", weddingId),
    supabase
      .from("seserahan_items")
      .select(
        "id, wedding_id, name, quantity, estimated_amount, status, budget_item_id, notes, sort_order, created_at, updated_at",
      )
      .eq("wedding_id", weddingId),
    supabase.from("uniform_people").select("*").eq("wedding_id", weddingId),
    supabase
      .from("album_photos")
      .select(
        "id, wedding_id, uploader_name, mime_type, size_bytes, status, consent_given, consent_at, created_at",
      )
      .eq("wedding_id", weddingId),
    supabase.from("thank_you_messages").select("*").eq("wedding_id", weddingId),
    supabase.from("ai_threads").select("*").eq("wedding_id", weddingId),
    supabase.from("ai_messages").select("*").eq("wedding_id", weddingId),
    supabase.from("ai_actions").select("*").eq("wedding_id", weddingId),
  ]);

  const exportedAt = new Date().toISOString();
  const bundle = buildWeddingExportBundle({
    exportedAt,
    wedding: wedding as ExportRecord,
    tables: {
      wedding_members: (members.data ?? []) as ExportRecord[],
      event_sessions: (sessions.data ?? []) as ExportRecord[],
      checklist_items: (checklistItems.data ?? []) as ExportRecord[],
      rundown_items: (rundownItems.data ?? []) as ExportRecord[],
      budget_categories: (budgetCategories.data ?? []) as ExportRecord[],
      budget_items: (budgetItems.data ?? []) as ExportRecord[],
      payments: (payments.data ?? []) as ExportRecord[],
      vendors: (vendors.data ?? []) as ExportRecord[],
      vendor_offers: (vendorOffers.data ?? []) as ExportRecord[],
      guest_groups: (guestGroups.data ?? []) as ExportRecord[],
      guests: (guests.data ?? []) as ExportRecord[],
      guest_sessions: (guestSessions.data ?? []) as ExportRecord[],
      invitations: (invitations.data ?? []) as ExportRecord[],
      rsvps: (rsvps.data ?? []) as ExportRecord[],
      guest_messages: (guestMessages.data ?? []) as ExportRecord[],
      checkins: (checkins.data ?? []) as ExportRecord[],
      gifts: (gifts.data ?? []) as ExportRecord[],
      attachments: (attachments.data ?? []) as ExportRecord[],
      notifications: (notifications.data ?? []) as ExportRecord[],
      registry_items: (registryItems.data ?? []) as ExportRecord[],
      registry_claims: (registryClaims.data ?? []) as ExportRecord[],
      parties: (parties.data ?? []) as ExportRecord[],
      budget_item_shares: (budgetItemShares.data ?? []) as ExportRecord[],
      contributions: (contributions.data ?? []) as ExportRecord[],
      guest_simulations: (guestSimulations.data ?? []) as ExportRecord[],
      savings_goals: (savingsGoals.data ?? []) as ExportRecord[],
      savings_deposits: (savingsDeposits.data ?? []) as ExportRecord[],
      receipt_scans: (receiptScans.data ?? []) as ExportRecord[],
      orders: (orders.data ?? []) as ExportRecord[],
      addons: (addons.data ?? []) as ExportRecord[],
      moodboards: (moodboards.data ?? []) as ExportRecord[],
      moodboard_images: (moodboardImages.data ?? []) as ExportRecord[],
      seserahan_items: (seserahanItems.data ?? []) as ExportRecord[],
      uniform_people: (uniformPeople.data ?? []) as ExportRecord[],
      album_photos: (albumPhotos.data ?? []) as ExportRecord[],
      thank_you_messages: (thankYouMessages.data ?? []) as ExportRecord[],
      ai_threads: (aiThreads.data ?? []) as ExportRecord[],
      ai_messages: (aiMessages.data ?? []) as ExportRecord[],
      ai_actions: (aiActions.data ?? []) as ExportRecord[],
    },
  });

  after(async () => {
    await writeAuditLog({
      weddingId,
      actorType: "user",
      actorId: user.id,
      action: "wedding.exported",
      entityType: "wedding",
      entityId: weddingId,
      meta: { format },
    });
  });

  const dateTag = exportedAt.slice(0, 10);
  const fileBase = `${slugifyFileName(wedding.display_name)}-${dateTag}`;

  if (format === "csv") {
    return new NextResponse(formatWeddingExportCsv(bundle), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileBase}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  return new NextResponse(JSON.stringify(bundle, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileBase}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
