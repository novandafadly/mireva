type AiEnv = { NODE_ENV?: string; ANTHROPIC_API_KEY?: string };

/**
 * Fitur AI (asisten dan pindai struk) tersedia bila kunci API terpasang, atau bila bukan
 * produksi (penyedia palsu hanya untuk pengembangan dan tes). Di produksi tanpa kunci, fitur
 * disembunyikan dan route AI membalas tidak tersedia, agar hasil palsu tidak tampak asli.
 */
export function isAiAvailable(env: AiEnv = process.env as AiEnv): boolean {
  if (env.ANTHROPIC_API_KEY?.trim()) return true;
  return env.NODE_ENV !== "production";
}
