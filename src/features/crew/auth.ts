import "server-only";
import { checkRateLimit, RATE_LIMIT_POLICIES } from "@/lib/rate-limit";
import { createServiceClient } from "@/lib/supabase/service";
import { generateToken, hashToken, verifyPin } from "@/lib/tokens";

export const MAX_PIN_ATTEMPTS = 5;
export const LOCKOUT_MINUTES = 15;

export type CrewAuthError =
  | "rate_limited"
  | "invalid_link"
  | "revoked"
  | "expired"
  | "locked"
  | "invalid_pin"
  | "server_error";

export type CrewAuthResult =
  | {
      ok: true;
      sessionToken: string;
      deviceId: string;
      weddingId: string;
      weddingName: string;
      sessions: { id: string; name: string; kind: string }[];
    }
  | {
      ok: false;
      error: CrewAuthError;
      retryAfterSeconds?: number;
      lockedUntil?: string;
    };

/**
 * Autentikasi crew dengan link token + PIN 6 digit (SPEC §2, Phase 1 §6).
 * Rate limit IP SELALU diperiksa sebelum `scrypt` (`verifyPin`) dipanggil.
 */
export async function authenticateCrewSession(params: {
  token: string;
  pin: string;
  deviceName: string;
  ip: string;
  now?: Date;
}): Promise<CrewAuthResult> {
  const now = params.now ?? new Date();

  // 1. Rate limit per IP SEBELUM komputasi scrypt.
  const limit = await checkRateLimit({
    key: `crew:session:ip:${params.ip}`,
    limit: RATE_LIMIT_POLICIES.crewSessionIp.limit,
    windowSeconds: RATE_LIMIT_POLICIES.crewSessionIp.windowSeconds,
  });
  if (!limit.allowed) {
    return { ok: false, error: "rate_limited", retryAfterSeconds: limit.retryAfterSeconds };
  }

  const supabase = createServiceClient();
  const tokenHash = hashToken(params.token);

  const { data: access, error: lookupErr } = await supabase
    .from("crew_access")
    .select(
      "id, wedding_id, pin_hash, expires_at, revoked_at, failed_attempts, locked_until, weddings (id, display_name, status)",
    )
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (lookupErr) return { ok: false, error: "server_error" };
  if (!access) return { ok: false, error: "invalid_link" };

  const wedding = Array.isArray(access.weddings) ? access.weddings[0] : access.weddings;
  if (!wedding || wedding.status !== "active") return { ok: false, error: "revoked" };
  if (access.revoked_at) return { ok: false, error: "revoked" };
  if (new Date(access.expires_at as string).getTime() <= now.getTime()) {
    return { ok: false, error: "expired" };
  }
  if (access.locked_until && new Date(access.locked_until as string).getTime() > now.getTime()) {
    return { ok: false, error: "locked", lockedUntil: access.locked_until as string };
  }

  // 2. Verifikasi PIN dengan scrypt.
  const validPin = await verifyPin(params.pin, access.pin_hash as string);
  if (!validPin) {
    // Setelah masa kunci lewat, hitungan salah mulai dari nol. Tanpa ini satu salah ketik
    // setelah kunci terbuka langsung mengunci lagi 15 menit.
    const lockExpired =
      access.locked_until !== null &&
      access.locked_until !== undefined &&
      new Date(access.locked_until as string).getTime() <= now.getTime();
    const previousAttempts = lockExpired ? 0 : Number(access.failed_attempts ?? 0);
    const nextAttempts = previousAttempts + 1;
    const shouldLock = nextAttempts >= MAX_PIN_ATTEMPTS;
    const lockedUntil = shouldLock
      ? new Date(now.getTime() + LOCKOUT_MINUTES * 60_000).toISOString()
      : null;

    await supabase
      .from("crew_access")
      .update({
        failed_attempts: nextAttempts,
        locked_until: lockedUntil,
      })
      .eq("id", access.id as string);

    return shouldLock
      ? { ok: false, error: "locked", lockedUntil: lockedUntil! }
      : { ok: false, error: "invalid_pin" };
  }

  // 3. PIN benar -> reset failed_attempts & locked_until, buat sesi perangkat baru.
  const sessionToken = generateToken();
  const sessionTokenHash = hashToken(sessionToken);
  const weddingId = access.wedding_id as string;

  const [resetRes, deviceRes, sessionsRes] = await Promise.all([
    supabase
      .from("crew_access")
      .update({ failed_attempts: 0, locked_until: null })
      .eq("id", access.id as string),
    supabase
      .from("crew_devices")
      .insert({
        wedding_id: weddingId,
        crew_access_id: access.id as string,
        device_name: params.deviceName.trim().slice(0, 80),
        session_token_hash: sessionTokenHash,
        last_seen_at: now.toISOString(),
      })
      .select("id")
      .single(),
    supabase
      .from("event_sessions")
      .select("id, name, kind")
      .eq("wedding_id", weddingId)
      .order("sort_order", { ascending: true }),
  ]);

  if (resetRes.error || deviceRes.error || !deviceRes.data) {
    return { ok: false, error: "server_error" };
  }

  return {
    ok: true,
    sessionToken,
    deviceId: deviceRes.data.id as string,
    weddingId,
    weddingName: wedding.display_name as string,
    sessions: (sessionsRes.data ?? []).map((row) => ({
      id: row.id as string,
      name: row.name as string,
      kind: row.kind as string,
    })),
  };
}

export type ResolvedCrewDevice = {
  deviceId: string;
  deviceName: string;
  weddingId: string;
};

export type CrewDeviceLookup =
  | { status: "ok"; device: ResolvedCrewDevice }
  | { status: "unauthorized" }
  /** Database tidak bisa dijangkau: sementara, klien harus mencoba lagi (bukan sesi dicabut). */
  | { status: "unavailable" };

/** Resolusi `Authorization: Bearer <sessionToken>` pada endpoint crew. */
export async function resolveCrewDevice(authHeader: string | null): Promise<CrewDeviceLookup> {
  if (!authHeader?.startsWith("Bearer ")) return { status: "unauthorized" };
  const rawToken = authHeader.slice(7).trim();
  if (rawToken.length < 22 || rawToken.length > 64) return { status: "unauthorized" };

  const supabase = createServiceClient();
  const { data: device, error } = await supabase
    .from("crew_devices")
    .select(
      "id, wedding_id, device_name, revoked_at, crew_access (expires_at, revoked_at), weddings (status)",
    )
    .eq("session_token_hash", hashToken(rawToken))
    .maybeSingle();

  if (error) return { status: "unavailable" };
  if (!device || device.revoked_at) return { status: "unauthorized" };
  const access = Array.isArray(device.crew_access) ? device.crew_access[0] : device.crew_access;
  const wedding = Array.isArray(device.weddings) ? device.weddings[0] : device.weddings;
  if (!access || access.revoked_at) return { status: "unauthorized" };
  if (new Date(access.expires_at as string).getTime() <= Date.now()) {
    return { status: "unauthorized" };
  }
  if (!wedding || wedding.status !== "active") return { status: "unauthorized" };

  // Pembaruan last_seen_at secara best-effort.
  void supabase
    .from("crew_devices")
    .update({ last_seen_at: new Date().toISOString() })
    .eq("id", device.id as string);

  return {
    status: "ok",
    device: {
      deviceId: device.id as string,
      deviceName: device.device_name as string,
      weddingId: device.wedding_id as string,
    },
  };
}
