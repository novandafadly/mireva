import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { publicRsvpPayloadSchema } from "@/features/invitation/schema";
import { checkRateLimits, clientIpFromHeaders, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";
import { createServiceClient } from "@/lib/supabase/service";

const NO_STORE = { "Cache-Control": "private, no-store" };

function mapRsvpError(message: string): { status: number; error: string } {
  if (message.includes("invalid_token")) return { status: 404, error: "invalid_token" };
  if (message.includes("invitation_not_published")) {
    return { status: 403, error: "invitation_not_published" };
  }
  if (message.includes("rsvp_deadline_passed")) {
    return { status: 422, error: "rsvp_deadline_passed" };
  }
  if (message.includes("session_not_invited")) {
    return { status: 403, error: "session_not_invited" };
  }
  if (message.includes("pax_exceeds_quota")) {
    return { status: 422, error: "pax_exceeds_quota" };
  }
  if (message.includes("message_too_long")) {
    return { status: 400, error: "message_too_long" };
  }
  return { status: 500, error: "server_error" };
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400, headers: NO_STORE });
  }

  const parsed = publicRsvpPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400, headers: NO_STORE });
  }

  const ip = clientIpFromHeaders(request.headers);
  const token = parsed.data.token;
  const limit = await checkRateLimits([
    {
      key: `rsvp:ip:${ip}`,
      limit: RATE_LIMIT_POLICIES.publicRsvpIp.limit,
      windowSeconds: RATE_LIMIT_POLICIES.publicRsvpIp.windowSeconds,
    },
    {
      key: `rsvp:token:${token}`,
      limit: RATE_LIMIT_POLICIES.publicRsvpToken.limit,
      windowSeconds: RATE_LIMIT_POLICIES.publicRsvpToken.windowSeconds,
    },
  ]);

  if (!limit.allowed) {
    return NextResponse.json(
      { error: "rate_limited" },
      {
        status: 429,
        headers: {
          ...NO_STORE,
          "Retry-After": String(limit.retryAfterSeconds),
        },
      },
    );
  }

  const supabase = createServiceClient();
  const responsesJson = parsed.data.responses.map((entry) => ({
    event_session_id: entry.eventSessionId,
    status: entry.status,
    pax_count: entry.status === "declined" ? 0 : entry.paxCount,
  }));

  const { data, error } = await supabase.rpc("rpc_submit_rsvp", {
    p_invite_token: token,
    p_responses: responsesJson,
    p_display_name: parsed.data.displayName ?? null,
    p_message: parsed.data.message ?? null,
  });

  if (error) {
    const mapped = mapRsvpError(error.message);
    return NextResponse.json({ error: mapped.error }, { status: mapped.status, headers: NO_STORE });
  }

  // Jika tamu meninggalkan ucapan, segarkan cache publik undangan terkait.
  if (parsed.data.message?.trim()) {
    const { data: guestRow } = await supabase
      .from("guests")
      .select("wedding_id")
      .eq("invite_token", token)
      .maybeSingle();
    if (guestRow?.wedding_id) {
      const { data: inv } = await supabase
        .from("invitations")
        .select("slug")
        .eq("wedding_id", guestRow.wedding_id as string)
        .maybeSingle();
      if (inv?.slug) {
        revalidateTag(`invitation:${String(inv.slug).toLowerCase()}`, "max");
      }
    }
  }

  const result = (data ?? {}) as {
    guest_id?: string;
    attending_count?: number;
    qr_token?: string | null;
  };
  return NextResponse.json(
    {
      ok: true,
      attendingCount: result.attending_count ?? 0,
      qrToken: result.qr_token ?? null,
    },
    { status: 200, headers: NO_STORE },
  );
}
