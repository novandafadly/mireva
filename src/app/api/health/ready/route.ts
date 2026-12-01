import { io } from "next/cache";
import { createReadinessHandler, probeSupabaseHealth } from "./readiness";

const handleReady = createReadinessHandler({ probe: probeSupabaseHealth });

export async function GET(): Promise<Response> {
  // Jangan prerender endpoint readiness saat build (Next.js Cache Components).
  await io();
  return handleReady();
}
