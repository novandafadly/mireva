import { publicEnv } from "@/lib/env";

const DEFAULT_TTL_MS = 10_000;
const PROBE_TIMEOUT_MS = 3_000;

export type ReadinessOptions = {
  probe: () => Promise<boolean>;
  ttlMs?: number;
  now?: () => number;
};

/**
 * Memeriksa kesiapan dependensi inti (gateway + Auth + DB Supabase) dengan
 * timeout singkat tanpa membuka detail galat ke publik.
 */
export async function probeSupabaseHealth(): Promise<boolean> {
  const env = publicEnv();
  const url = `${env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/+$/, "")}/auth/v1/health`;
  const response = await fetch(url, {
    method: "GET",
    headers: { apikey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY },
    cache: "no-store",
    signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
  });
  return response.ok;
}

/**
 * Factory handler readiness dengan cache in-memory 10 detik agar probe uptime
 * berulang tidak membebani database.
 */
export function createReadinessHandler({
  probe,
  ttlMs = DEFAULT_TTL_MS,
  now = Date.now,
}: ReadinessOptions) {
  let cached: { ready: boolean; expiresAt: number } | null = null;

  return async function handleReady(): Promise<Response> {
    const current = now();
    let ready: boolean;

    if (cached && current < cached.expiresAt) {
      ready = cached.ready;
    } else {
      try {
        ready = await probe();
      } catch {
        ready = false;
      }
      cached = { ready, expiresAt: current + ttlMs };
    }

    return Response.json(
      { status: ready ? "ready" : "degraded" },
      {
        status: ready ? 200 : 503,
        headers: { "Cache-Control": "no-store" },
      },
    );
  };
}
