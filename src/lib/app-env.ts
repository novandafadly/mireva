/**
 * Penentuan tag environment aplikasi. Sengaja terpisah dari `env.ts` yang memuat Zod: modul ini
 * ikut ke bundel klien lewat `instrumentation-client`, jadi tidak boleh menarik pustaka validasi.
 */

export const APP_ENVS = ["local", "staging", "production"] as const;
export type AppEnv = (typeof APP_ENVS)[number];

type RawEnv = Record<string, string | undefined>;

/** Menentukan tag environment aplikasi (`local|staging|production`) untuk observability. */
export function resolveAppEnv(raw: RawEnv = process.env): AppEnv {
  const explicit = raw.NEXT_PUBLIC_APP_ENV?.trim();
  if (explicit === "local" || explicit === "staging" || explicit === "production") {
    return explicit;
  }
  return raw.NODE_ENV === "production" ? "production" : "local";
}
