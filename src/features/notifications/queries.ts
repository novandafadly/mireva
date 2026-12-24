import "server-only";
import { DEFAULT_TIMEZONE, isWeddingTimezone, type WeddingTimezone } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { notificationHref, type NotificationKind } from "./helpers";

export type InAppNotification = {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  channel: "email" | "in_app";
  readAt: string | null;
  createdAt: string;
  href: string;
};

export type NotificationCenterData = {
  items: InAppNotification[];
  unreadCount: number;
  timezone: WeddingTimezone;
};

/**
 * Mengambil notifikasi milik pengguna aktif pada wedding ini (baik `in_app` maupun `email`
 * agar pengingat H-3 tetap muncul di lonceng walau Resend aktif). Dibatasi RLS
 * (`notifications_select` & `notifications_update_read` mensyaratkan `user_id = auth.uid()`).
 */
export async function getMyNotifications(
  weddingId: string,
  userId: string,
): Promise<NotificationCenterData> {
  try {
    const supabase = await createClient();
    const [rowsRes, unreadRes, weddingRes] = await Promise.all([
      supabase
        .from("notifications")
        .select("id, kind, title, body, channel, read_at, created_at")
        .eq("wedding_id", weddingId)
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("wedding_id", weddingId)
        .eq("user_id", userId)
        .is("read_at", null),
      supabase.from("weddings").select("timezone").eq("id", weddingId).maybeSingle(),
    ]);

    const rawTz = (weddingRes.data?.timezone as string | undefined) ?? DEFAULT_TIMEZONE;
    const timezone = isWeddingTimezone(rawTz) ? rawTz : DEFAULT_TIMEZONE;

    if (rowsRes.error) {
      return { items: [], unreadCount: 0, timezone };
    }

    const items: InAppNotification[] = (rowsRes.data ?? []).map((row) => {
      const kind = row.kind as NotificationKind;
      return {
        id: row.id as string,
        kind,
        title: row.title as string,
        body: (row.body as string) ?? "",
        channel: (row.channel as "email" | "in_app") ?? "in_app",
        readAt: (row.read_at as string | null) ?? null,
        createdAt: row.created_at as string,
        href: notificationHref(weddingId, kind),
      };
    });

    const localUnread = items.filter((item) => item.readAt === null).length;
    const unreadCount =
      typeof unreadRes.count === "number" ? Math.max(unreadRes.count, localUnread) : localUnread;

    return { items, unreadCount, timezone };
  } catch {
    return { items: [], unreadCount: 0, timezone: DEFAULT_TIMEZONE };
  }
}
