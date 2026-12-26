import { publicEnv } from "@/lib/env";
import { turnstileMisconfigured } from "@/lib/turnstile-config";

const DEFAULT_TTL_MS = 10_000;
const PROBE_TIMEOUT_MS = 3_000;

export type ReadinessOptions = {
  probe: () => Promise<boolean>;
  ttlMs?: number;
  now?: () => number;
};

type Fetcher = typeof fetch;

/** Gateway + Auth: `/auth/v1/health` tidak menyentuh database. */
export async function probeAuthHealth(fetcher: Fetcher = fetch): Promise<boolean> {
  const env = publicEnv();
  const url = `${env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/+$/, "")}/auth/v1/health`;
  const response = await fetcher(url, {
    method: "GET",
    headers: { apikey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY },
    cache: "no-store",
    signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
  });
  await response.body?.cancel();
  return response.ok;
}

/**
 * Satu kueri ringan lewat REST (`limit=1`) supaya database ikut diperiksa. Kunci publik
 * tanpa sesi boleh ditolak RLS (401/403) atau mengembalikan daftar kosong: keduanya berarti
 * Postgres menjawab. Yang dianggap gagal hanya 5xx dari PostgREST (database mati atau tidak
 * terjangkau) atau galat jaringan dan timeout.
 */
export async function probeDatabase(fetcher: Fetcher = fetch): Promise<boolean> {
  const env = publicEnv();
  const url = `${env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/weddings?select=id&limit=1`;
  const response = await fetcher(url, {
    method: "GET",
    headers: {
      apikey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
  });
  await response.body?.cancel();
  return response.status < 500;
}

/**
 * Memeriksa kesiapan dependensi inti (gateway, Auth, dan database Supabase) dengan
 * timeout singkat tanpa membuka detail galat ke publik.
 */
export async function probeSupabaseHealth(): Promise<boolean> {
  const [auth, database] = await Promise.all([probeAuthHealth(), probeDatabase()]);
  if (turnstileMisconfigured()) {
    console.error(
      "[readiness] TURNSTILE_SECRET_KEY terisi tetapi kunci situs kosong; formulir yang memakai Turnstile akan terkunci.",
    );
    return false;
  }
  return auth && database;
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
