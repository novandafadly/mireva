import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authenticateCrewSession } from "@/features/crew/auth";
import { clientIpFromHeaders } from "@/lib/rate-limit";

const NO_STORE = { "Cache-Control": "private, no-store" };

const sessionRequestSchema = z.object({
  token: z.string().trim().min(22).max(64),
  pin: z
    .string()
    .trim()
    .regex(/^\d{6}$/),
  deviceName: z.string().trim().min(1).max(80),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400, headers: NO_STORE });
  }

  const parsed = sessionRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400, headers: NO_STORE });
  }

  const ip = clientIpFromHeaders(request.headers);
  const result = await authenticateCrewSession({
    token: parsed.data.token,
    pin: parsed.data.pin,
    deviceName: parsed.data.deviceName,
    ip,
  });

  if (!result.ok) {
    const status =
      result.error === "rate_limited"
        ? 429
        : result.error === "locked"
          ? 423
          : result.error === "invalid_pin" || result.error === "invalid_link"
            ? 401
            : result.error === "expired" || result.error === "revoked"
              ? 403
              : 500;
    const headers: Record<string, string> = { ...NO_STORE };
    if (result.retryAfterSeconds) headers["Retry-After"] = String(result.retryAfterSeconds);
    return NextResponse.json(
      { error: result.error, lockedUntil: result.lockedUntil },
      { status, headers },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      sessionToken: result.sessionToken,
      deviceId: result.deviceId,
      weddingId: result.weddingId,
      weddingName: result.weddingName,
      sessions: result.sessions,
    },
    { status: 200, headers: NO_STORE },
  );
}
