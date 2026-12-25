import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { brand } from "@/config/brand";
import { computeReminderHorizon, isWithinReminderHorizon } from "@/features/notifications/helpers";
import {
  buildReminderDigests,
  isCreationDayTask,
  sendWithRetry,
  type ReminderItem,
} from "@/features/notifications/digest";
import { DEFAULT_TIMEZONE, isWeddingTimezone } from "@/lib/dates";
import { getEmailSender } from "@/lib/email";
import { reportEmailSendFailure } from "@/lib/email/reporting";
import { serverEnv } from "@/lib/env";
import { formatRupiah } from "@/lib/money";
import { createServiceClient } from "@/lib/supabase/service";

const NO_STORE = { "Cache-Control": "no-store" };

function verifyBearerSecret(authHeader: string | null, expectedSecret: string): boolean {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return false;
  const candidate = authHeader.slice("Bearer ".length).trim();
  if (!candidate) return false;
  const expectedBuf = Buffer.from(expectedSecret, "utf8");
  const candidateBuf = Buffer.from(candidate, "utf8");
  if (expectedBuf.length !== candidateBuf.length) return false;
  return timingSafeEqual(expectedBuf, candidateBuf);
}

/**
 * Cron harian terpadu (dipicu systemd timer di VPS OCI, D-032 / Phase 2.5):
 * 1. Pengingat pembayaran & checklist jatuh tempo <= H+3 di zona waktu wedding (idempoten lewat `dedupe_key`).
 * 2. Prune `private.rate_limits` (> 24 jam) & GC objek yatim `wedding-files` (> 60 menit).
 * 3. Mencatat ringkasan ke `public.audit_logs`.
 */
export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  const env = serverEnv();
  if (!env.CRON_SECRET) {
    return NextResponse.json(
      { ok: false, error: "cron_secret_not_configured" },
      { status: 503, headers: NO_STORE },
    );
  }

  if (!verifyBearerSecret(authHeader, env.CRON_SECRET)) {
    return NextResponse.json(
      { ok: false, error: "unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }

  const service = createServiceClient();
  const now = new Date();
  // Ambil batas paling awal di zona Indonesia (WIT, UTC+9), lalu saring presisi per zona wedding.
  const maxHorizonDate = computeReminderHorizon(now, "Asia/Jayapura", 3);

  // Urut berdasarkan tenggat lalu id supaya hasil stabil dan adil antar wedding; 200 baris
  // per tabel per jalan (cron harian mengejar sisanya pada hari berikutnya bila perlu).
  const [paymentsRes, checklistRes] = await Promise.all([
    service
      .from("payments")
      .select(
        "id, wedding_id, label, amount, due_date, weddings (display_name, status, timezone, created_at)",
      )
      .eq("status", "scheduled")
      .lte("due_date", maxHorizonDate)
      .order("due_date", { ascending: true })
      .order("id", { ascending: true })
      .limit(200),
    service
      .from("checklist_items")
      .select(
        "id, wedding_id, title, due_date, assignee_member_id, weddings (display_name, status, timezone, created_at)",
      )
      .in("status", ["todo", "in_progress"])
      .lte("due_date", maxHorizonDate)
      .order("due_date", { ascending: true })
      .order("id", { ascending: true })
      .limit(200),
  ]);

  const items: ReminderItem[] = [];

  type WeddingJoin = {
    display_name: string;
    status: string;
    timezone?: string;
    created_at?: string;
  };
  const weddingOf = (value: unknown): WeddingJoin | null => {
    const wedding = Array.isArray(value) ? value[0] : value;
    return wedding && typeof wedding === "object" ? (wedding as WeddingJoin) : null;
  };

  for (const row of paymentsRes.data ?? []) {
    const wedding = weddingOf(row.weddings);
    if (!wedding || wedding.status !== "active" || !row.due_date) continue;
    const tz = isWeddingTimezone(wedding.timezone ?? "")
      ? (wedding.timezone as never)
      : DEFAULT_TIMEZONE;
    if (!isWithinReminderHorizon(row.due_date, now, tz, 3)) continue;
    items.push({
      weddingId: row.wedding_id,
      weddingName: wedding.display_name,
      timezone: tz,
      createdAt: wedding.created_at ?? now.toISOString(),
      kind: "payment_due",
      label: row.label,
      amountLabel: typeof row.amount === "number" ? formatRupiah(row.amount) : undefined,
      dueDate: row.due_date,
      assigneeMemberId: null,
    });
  }

  for (const row of checklistRes.data ?? []) {
    const wedding = weddingOf(row.weddings);
    if (!wedding || wedding.status !== "active" || !row.due_date) continue;
    const tz = isWeddingTimezone(wedding.timezone ?? "")
      ? (wedding.timezone as never)
      : DEFAULT_TIMEZONE;
    if (!isWithinReminderHorizon(row.due_date, now, tz, 3)) continue;
    const createdAt = wedding.created_at ?? now.toISOString();
    // Tenggat yang terjepit ke hari pembuatan wedding bukan tenggat nyata.
    if (isCreationDayTask({ dueDate: row.due_date, createdAt }, tz)) continue;
    items.push({
      weddingId: row.wedding_id,
      weddingName: wedding.display_name,
      timezone: tz,
      createdAt,
      kind: "checklist_due",
      label: row.title,
      dueDate: row.due_date,
      assigneeMemberId: (row as { assignee_member_id?: string | null }).assignee_member_id ?? null,
    });
  }

  const weddingIds = [...new Set(items.map((c) => c.weddingId))];
  const assigneeMemberIds = [
    ...new Set(
      items
        .map((c) => c.assigneeMemberId)
        .filter((id): id is string => typeof id === "string" && id.length > 0),
    ),
  ];
  const ownersByWedding = new Map<string, string[]>();
  const userByMemberId = new Map<string, string>();
  const emailByUser = new Map<string, string>();

  if (weddingIds.length > 0) {
    const [ownersRes, assigneesRes] = await Promise.all([
      service
        .from("wedding_members")
        .select("wedding_id, user_id")
        .in("wedding_id", weddingIds)
        .eq("role", "owner"),
      assigneeMemberIds.length > 0
        ? service
            .from("wedding_members")
            .select("id, user_id, wedding_id")
            .in("id", assigneeMemberIds)
        : Promise.resolve({ data: [] as { id: string; user_id: string; wedding_id: string }[] }),
    ]);

    const userIds = new Set<string>();
    for (const owner of ownersRes.data ?? []) {
      const list = ownersByWedding.get(owner.wedding_id);
      if (list) {
        if (!list.includes(owner.user_id)) list.push(owner.user_id);
      } else {
        ownersByWedding.set(owner.wedding_id, [owner.user_id]);
      }
      userIds.add(owner.user_id);
    }

    for (const member of assigneesRes.data ?? []) {
      if (member.id && member.user_id) {
        userByMemberId.set(`${member.wedding_id}:${member.id}`, member.user_id);
        userIds.add(member.user_id);
      }
    }

    // public.profiles tidak menyimpan kolom email; ambil langsung dari Auth admin.
    await Promise.all(
      [...userIds].map(async (userId) => {
        try {
          const { data: authUser, error: authErr } = await service.auth.admin.getUserById(userId);
          if (!authErr && authUser.user?.email) {
            emailByUser.set(userId, authUser.user.email);
          }
        } catch {
          // Biarkan kosong; notifikasi tetap tersimpan sebagai in_app bila alamat tidak tersedia.
        }
      }),
    );
  }

  const sender = getEmailSender();
  let enqueued = 0;
  let sent = 0;
  let failed = 0;
  let skippedDuplicates = 0;

  const digests = buildReminderDigests({ items, ownersByWedding, userByMemberId, now });

  for (const digest of digests) {
    const recipient = emailByUser.get(digest.userId);
    const { data: enqueueRows, error: enqueueErr } = await service.rpc("rpc_enqueue_notification", {
      p_wedding_id: digest.weddingId,
      p_user_id: digest.userId,
      p_dedupe_key: digest.dedupeKey,
      p_channel: sender && recipient ? "email" : "in_app",
      p_kind: "checklist_due",
      p_title: digest.title,
      p_body: digest.body,
    });

    if (enqueueErr || !Array.isArray(enqueueRows) || enqueueRows.length === 0) {
      failed += 1;
      continue;
    }

    const row = enqueueRows[0] as { id: string; inserted: boolean };
    if (!row.inserted) {
      skippedDuplicates += 1;
      continue;
    }

    enqueued += 1;
    if (!sender || !recipient) {
      await service.rpc("rpc_mark_notification_delivery", {
        p_id: row.id,
        p_status: "sent",
        p_error_message: null,
      });
      sent += 1;
      continue;
    }

    const result = await sendWithRetry(async () => {
      await sender.send({
        to: recipient,
        subject: `[${brand.name}] ${digest.title}`,
        text: digest.body,
      });
    });
    if (result.ok) {
      await service.rpc("rpc_mark_notification_delivery", {
        p_id: row.id,
        p_status: "sent",
        p_error_message: null,
      });
      sent += 1;
    } else {
      const message = result.error instanceof Error ? result.error.message : "send_failed";
      reportEmailSendFailure(result.error, { context: "cron.reminders" });
      await service.rpc("rpc_mark_notification_delivery", {
        p_id: row.id,
        p_status: "failed",
        p_error_message: message,
      });
      failed += 1;
    }
  }

  // Pemeliharaan harian terpadu: prune rate_limits + GC file yatim
  const { data: prunedRateLimitsRaw } = await service.rpc("rpc_prune_rate_limits", {
    p_older_than_seconds: 86400,
  });
  const { data: orphans } = await service.rpc("rpc_list_orphan_wedding_files", {
    p_older_than_minutes: 60,
    p_limit: 200,
  });

  const orphanPaths = Array.isArray(orphans)
    ? orphans
        .map((r) => (typeof r.path === "string" ? r.path : null))
        .filter((p): p is string => p !== null)
    : [];

  let orphanFilesDeleted = 0;
  if (orphanPaths.length > 0) {
    const { error: rmErr } = await service.storage.from("wedding-files").remove(orphanPaths);
    if (!rmErr) orphanFilesDeleted = orphanPaths.length;
  }

  const prunedRateLimits = typeof prunedRateLimitsRaw === "number" ? prunedRateLimitsRaw : 0;

  await service.rpc("rpc_write_audit_log", {
    p_wedding_id: null,
    p_actor_type: "system",
    p_actor_id: "cron:reminders",
    p_action: "cron.reminders",
    p_entity_type: "system",
    p_entity_id: null,
    p_meta: {
      enqueued,
      sent,
      failed,
      skippedDuplicates,
      prunedRateLimits,
      orphanFilesDeleted,
    },
  });

  return NextResponse.json(
    {
      ok: true,
      enqueued,
      sent,
      failed,
      skippedDuplicates,
      prunedRateLimits,
      orphanFilesDeleted,
    },
    { status: 200, headers: NO_STORE },
  );
}
