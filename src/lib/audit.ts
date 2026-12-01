import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import type { Json } from "@/lib/supabase/database.types";

export type AuditActorType = "user" | "crew" | "guest" | "system" | "admin";

export type AuditLogInput = {
  weddingId: string | null;
  actorType: AuditActorType;
  actorId?: string | null;
  action: string;
  entityType?: string;
  entityId?: string | null;
  meta?: Record<string, Json | undefined>;
};

function sanitizeMeta(meta?: Record<string, Json | undefined>): Record<string, Json> {
  if (!meta) return {};
  const clean: Record<string, Json> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (value !== undefined) {
      clean[key] = value;
    }
  }
  return clean;
}

/**
 * Menulis jejak audit append-only melalui wrapper RPC `service_role`.
 * Gunakan di dalam `after()` bila pencatatan tidak boleh memblokir respons klien.
 */
export async function writeAuditLog(input: AuditLogInput): Promise<string | null> {
  const service = createServiceClient();
  const { data, error } = await service.rpc("rpc_write_audit_log", {
    p_wedding_id: input.weddingId,
    p_actor_type: input.actorType,
    p_actor_id: input.actorId ?? null,
    p_action: input.action,
    p_entity_type: input.entityType ?? "",
    p_entity_id: input.entityId ?? null,
    p_meta: sanitizeMeta(input.meta),
  });
  if (error) {
    console.error("[audit] gagal menulis audit_logs:", error.message);
    return null;
  }
  return typeof data === "string" ? data : null;
}
