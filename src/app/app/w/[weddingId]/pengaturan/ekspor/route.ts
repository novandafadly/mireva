import { after, NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { createClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/paginate";
import {
  buildWeddingExportBundle,
  formatWeddingExportCsv,
  type ExportRecord,
} from "@/features/weddings/export";

const EXPORT_TABLES: readonly (readonly [table: string, columns: string])[] = [
  ["wedding_members", "id, user_id, role, permissions, display_name, created_at"],
  ["event_sessions", "*"],
  ["checklist_items", "*"],
  ["rundown_items", "*"],
  ["budget_categories", "*"],
  ["budget_items", "*"],
  ["payments", "*"],
  ["vendors", "*"],
  ["vendor_offers", "*"],
  ["guest_groups", "*"],
  [
    "guests",
    "id, wedding_id, group_id, name, phone, category, side, pax_quota, notes, source, sent_at, opened_at, created_at, updated_at",
  ],
  ["guest_sessions", "*"],
  ["invitations", "*"],
  ["rsvps", "*"],
  ["guest_messages", "*"],
  ["checkins", "*"],
  ["gifts", "*"],
  ["attachments", "id, entity_type, entity_id, file_name, mime_type, size_bytes, created_at"],
  [
    "notifications",
    "id, wedding_id, user_id, kind, channel, title, body, status, sent_at, read_at, created_at",
  ],
  [
    "registry_items",
    "id, wedding_id, title, description, external_url, mode, target_amount, is_active, sort_order, created_at, updated_at",
  ],
  ["registry_claims", "*"],
  ["parties", "*"],
  ["budget_item_shares", "*"],
  ["contributions", "*"],
  ["guest_simulations", "*"],
  ["savings_goals", "*"],
  ["savings_deposits", "*"],
  ["receipt_scans", "*"],
  [
    "orders",
    "id, wedding_id, user_id, kind, plan_key, addon_key, quantity, amount_idr, provider, provider_order_id, status, paid_at, refunded_at, created_at, updated_at",
  ],
  ["addons", "*"],
  ["moodboards", "*"],
  ["moodboard_images", "id, wedding_id, moodboard_id, caption, palette, sort_order, created_at"],
  [
    "seserahan_items",
    "id, wedding_id, name, quantity, estimated_amount, status, budget_item_id, notes, sort_order, created_at, updated_at",
  ],
  ["uniform_people", "*"],
  [
    "album_photos",
    "id, wedding_id, uploader_name, mime_type, size_bytes, status, consent_given, consent_at, created_at",
  ],
  ["thank_you_messages", "*"],
  ["ai_threads", "*"],
  ["ai_messages", "*"],
  ["ai_actions", "*"],
];

const EXPORT_BATCH_SIZE = 8;

/** Kolom urutan stabil untuk paginasi; `guest_sessions` tidak punya kolom id (kunci gabungan). */
function orderColumns(table: string): string[] {
  return table === "guest_sessions" ? ["guest_id", "event_session_id"] : ["id"];
}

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

  // Per batch agar tidak membanjiri pool koneksi DB. Tiap tabel dibaca per halaman sampai habis
  // (batas 1.000 baris per permintaan) dan galat apa pun menggagalkan ekspor: berkas yang
  // terpotong atau kosong diam-diam lebih berbahaya daripada tidak ada berkas.
  const tables: Record<string, ExportRecord[]> = {};
  try {
    for (let i = 0; i < EXPORT_TABLES.length; i += EXPORT_BATCH_SIZE) {
      const batch = EXPORT_TABLES.slice(i, i + EXPORT_BATCH_SIZE);
      const loaded = await Promise.all(
        batch.map(([table, columns]) =>
          fetchAllRows((from, to) => {
            let query = supabase
              .from(table as never)
              .select(columns)
              .eq("wedding_id", weddingId);
            for (const column of orderColumns(table)) query = query.order(column);
            return query.range(from, to);
          }),
        ),
      );
      batch.forEach(([table], index) => {
        tables[table] = loaded[index] as unknown as ExportRecord[];
      });
    }
  } catch {
    return NextResponse.json(
      {
        error: "export_failed",
        message:
          "Ekspor gagal karena sebagian data tidak bisa dibaca. Tidak ada berkas yang dibuat supaya kamu tidak menyimpan salinan yang tidak lengkap. Coba lagi sebentar lagi.",
      },
      { status: 500, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const exportedAt = new Date().toISOString();
  const bundle = buildWeddingExportBundle({
    exportedAt,
    wedding: wedding as ExportRecord,
    tables,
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
