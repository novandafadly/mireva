import { NextResponse, type NextRequest } from "next/server";
import { publicOpenedPayloadSchema } from "@/features/invitation/schema";
import { checkRateLimits, clientIpFromHeaders, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";
import { createServiceClient } from "@/lib/supabase/service";

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400, headers: NO_STORE });
  }

  const parsed = publicOpenedPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400, headers: NO_STORE });
  }

  const ip = clientIpFromHeaders(request.headers);
  const token = parsed.data.token;
  const limit = await checkRateLimits([
    {
      key: `opened:ip:${ip}`,
      limit: RATE_LIMIT_POLICIES.publicOpenedIp.limit,
      windowSeconds: RATE_LIMIT_POLICIES.publicOpenedIp.windowSeconds,
    },
    {
      key: `opened:token:${token}`,
      limit: RATE_LIMIT_POLICIES.publicOpenedToken.limit,
      windowSeconds: RATE_LIMIT_POLICIES.publicOpenedToken.windowSeconds,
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
  const { data, error } = await supabase.rpc("rpc_mark_invitation_opened", {
    p_invite_token: token,
  });
  if (error) {
    return NextResponse.json({ error: "server_error" }, { status: 500, headers: NO_STORE });
  }

  return NextResponse.json({ ok: Boolean(data) }, { status: 200, headers: NO_STORE });
}
