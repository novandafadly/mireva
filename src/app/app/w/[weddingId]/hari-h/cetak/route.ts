import { NextResponse } from "next/server";
import { z } from "zod";
import { canView } from "@/features/members/access";
import { buildGuestListPdf, buildRundownPdf } from "@/features/event-day/pdf";
import { orderRundownForPrint, type RundownItem } from "@/features/rundown/schema";
import { getWeddingContext } from "@/features/weddings/queries";
import { DEFAULT_TIMEZONE, formatClock, isWeddingTimezone } from "@/lib/dates";
import { fetchAllResult } from "@/lib/supabase/paginate";
import { createClient } from "@/lib/supabase/server";

const idSchema = z.uuid();
const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET(request: Request, context: { params: Promise<{ weddingId: string }> }) {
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
  if (!access || !canView(access, "event_day")) {
    return NextResponse.json({ error: "forbidden" }, { status: 403, headers: NO_STORE });
  }

  const wantsGuestList = new URL(request.url).searchParams.get("doc") === "tamu";
  if (wantsGuestList && !canView(access, "guests")) {
    // Tanpa izin modul Tamu, RLS mengembalikan daftar kosong dan PDF akan tampak "0 tamu".
    return NextResponse.json(
      {
        error: "forbidden_guests",
        message:
          "Kamu tidak punya izin melihat daftar tamu, jadi PDF daftar tamu tidak bisa dibuat. Minta pemilik wedding membuka izin modul Tamu.",
      },
      { status: 403, headers: NO_STORE },
    );
  }

  const { data: wedding } = await supabase
    .from("weddings")
    .select("display_name, date_start, timezone")
    .eq("id", weddingId)
    .maybeSingle();
  if (!wedding) {
    return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
  }

  const url = new URL(request.url);
  const docType = url.searchParams.get("doc") === "tamu" ? "tamu" : "rundown";
  const timezone = isWeddingTimezone(wedding.timezone) ? wedding.timezone : DEFAULT_TIMEZONE;
  const dateLabel = wedding.date_start ?? "Tanggal belum ditetapkan";

  if (docType === "rundown") {
    const [sessionsRes, itemsRes] = await Promise.all([
      supabase
        .from("event_sessions")
        .select("id, name, sort_order")
        .eq("wedding_id", weddingId)
        .order("sort_order", { ascending: true }),
      supabase
        .from("rundown_items")
        .select(
          "id, event_session_id, title, starts_at, duration_min, pic_text, pic_member_id, location, notes, sort_order",
        )
        .eq("wedding_id", weddingId),
    ]);

    const memberIds = [
      ...new Set(
        (itemsRes.data ?? [])
          .map((item) => item.pic_member_id)
          .filter((id): id is string => typeof id === "string" && id.length > 0),
      ),
    ];
    const picNameByMemberId = new Map<string, string>();
    if (memberIds.length > 0) {
      const { data: members } = await supabase
        .from("wedding_members")
        .select("id, user_id")
        .eq("wedding_id", weddingId)
        .in("id", memberIds);
      const userIds = [
        ...new Set(
          (members ?? [])
            .map((m) => m.user_id)
            .filter((id): id is string => typeof id === "string" && id.length > 0),
        ),
      ];
      if (userIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", userIds);
        const nameByUserId = new Map<string, string>();
        for (const p of profiles ?? []) {
          if (typeof p.full_name === "string" && p.full_name.trim()) {
            nameByUserId.set(p.id, p.full_name.trim());
          }
        }
        for (const m of members ?? []) {
          const fullName = nameByUserId.get(m.user_id);
          if (fullName) picNameByMemberId.set(m.id, fullName);
        }
      }
    }

    const rundownItems: RundownItem[] = (itemsRes.data ?? []).map((row) => ({
      id: row.id,
      eventSessionId: row.event_session_id ?? null,
      title: row.title,
      startsAt: row.starts_at ? new Date(row.starts_at).toISOString() : null,
      durationMin: row.duration_min ?? null,
      picText: row.pic_text ?? "",
      picMemberId: row.pic_member_id ?? null,
      location: row.location ?? "",
      notes: row.notes ?? "",
      sortOrder: row.sort_order,
    }));
    const ordered = orderRundownForPrint(
      (sessionsRes.data ?? []).map((s) => ({ id: s.id, name: s.name, sortOrder: s.sort_order })),
      rundownItems,
    );

    const bytes = await buildRundownPdf({
      weddingName: wedding.display_name,
      dateLabel,
      items: ordered.map(({ sessionName, item }) => ({
        sessionName,
        timeLabel: item.startsAt ? formatClock(item.startsAt, timezone) : "--:--",
        title: item.title,
        durationMin: item.durationMin,
        pic:
          item.picText.trim() ||
          (item.picMemberId ? picNameByMemberId.get(item.picMemberId) : "") ||
          "",
        location: item.location,
      })),
    });

    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="rundown-hari-h.pdf"`,
        ...NO_STORE,
      },
    });
  }

  const [guestsRes, rsvpsRes, groupsRes, guestSessionsRes, sessionsRes] = await Promise.all([
    fetchAllResult((from, to) =>
      supabase
        .from("guests")
        .select("id, name, category, side, pax_quota, notes, group_id")
        .eq("wedding_id", weddingId)
        .order("id")
        .range(from, to),
    ),
    fetchAllResult((from, to) =>
      supabase
        .from("rsvps")
        .select("guest_id, status, pax_count")
        .eq("wedding_id", weddingId)
        .order("id")
        .range(from, to),
    ),
    supabase.from("guest_groups").select("id, name").eq("wedding_id", weddingId),
    fetchAllResult((from, to) =>
      supabase
        .from("guest_sessions")
        .select("guest_id, event_session_id")
        .eq("wedding_id", weddingId)
        .order("guest_id")
        .order("event_session_id")
        .range(from, to),
    ),
    supabase
      .from("event_sessions")
      .select("id, name")
      .eq("wedding_id", weddingId)
      .order("sort_order", { ascending: true }),
  ]);

  if (guestsRes.error || rsvpsRes.error || groupsRes.error || guestSessionsRes.error) {
    return NextResponse.json(
      {
        error: "load_failed",
        message:
          "Daftar tamu tidak bisa dimuat sekarang, jadi PDF tidak dibuat. Coba lagi sebentar lagi.",
      },
      { status: 500, headers: NO_STORE },
    );
  }

  const groupNameById = new Map<string, string>();
  for (const grp of groupsRes.data ?? []) {
    groupNameById.set(grp.id, grp.name);
  }
  const sessionNameById = new Map<string, string>();
  for (const s of sessionsRes.data ?? []) {
    sessionNameById.set(s.id, s.name);
  }
  const sessionNamesByGuest = new Map<string, string[]>();
  for (const gs of guestSessionsRes.data ?? []) {
    const label = sessionNameById.get(gs.event_session_id);
    if (!label) continue;
    const list = sessionNamesByGuest.get(gs.guest_id);
    if (list) list.push(label);
    else sessionNamesByGuest.set(gs.guest_id, [label]);
  }

  const rsvpByGuest = new Map<string, { attending: number; pax: number; declined: number }>();
  for (const r of rsvpsRes.data ?? []) {
    const cur = rsvpByGuest.get(r.guest_id) ?? { attending: 0, pax: 0, declined: 0 };
    if (r.status === "attending") {
      cur.attending += 1;
      cur.pax = Math.max(cur.pax, r.pax_count);
    } else {
      cur.declined += 1;
    }
    rsvpByGuest.set(r.guest_id, cur);
  }

  const bytes = await buildGuestListPdf({
    weddingName: wedding.display_name,
    dateLabel,
    guests: (guestsRes.data ?? []).map((g) => {
      const r = rsvpByGuest.get(g.id);
      const rsvpSummary = !r ? "Belum RSVP" : r.attending > 0 ? `Hadir (${r.pax})` : "Tidak hadir";
      const assignedSessions = sessionNamesByGuest.get(g.id) ?? [];
      return {
        name: g.name,
        category: g.category,
        side: g.side,
        paxQuota: g.pax_quota,
        rsvpSummary,
        notes: g.notes,
        groupName: g.group_id ? groupNameById.get(g.group_id) : undefined,
        sessionsLabel: assignedSessions.length > 0 ? assignedSessions.join(", ") : undefined,
      };
    }),
  });

  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="daftar-tamu-alfabetis.pdf"`,
      ...NO_STORE,
    },
  });
}
