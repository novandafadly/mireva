import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { serverEnv } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/service";

const NO_STORE = { "Cache-Control": "no-store" };

function verifyBearerSecret(authHeader: string | null, expectedSecret: string): boolean {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return false;
  const candidate = authHeader.slice("Bearer ".length).trim();
  if (!candidate) return false;

  const expectedBuf = Buffer.from(expectedSecret, "utf8");
  const candidateBuf = Buffer.from(candidate, "utf8");
  if (expectedBuf.length !== candidateBuf.length) return false;
  return timingSafeEqual(expectedBuf, candidateBuf);
}

/**
 * Job pemeliharaan terjadwal (dipicu systemd timer di VPS):
 * 1. Prune `private.rate_limits` yang lebih tua dari 24 jam.
 * 2. GC objek yatim di bucket `wedding-files` yang lebih tua dari 60 menit
 *    dan tidak punya baris metadata di `public.attachments`.
 * 3. Catat hasil ke `public.audit_logs`.
 */
export async function POST(request: Request) {
  const env = serverEnv();
  if (!env.CRON_SECRET) {
    return NextResponse.json(
      { ok: false, error: "cron_secret_not_configured" },
      { status: 503, headers: NO_STORE },
    );
  }

  if (!verifyBearerSecret(request.headers.get("authorization"), env.CRON_SECRET)) {
    return NextResponse.json(
      { ok: false, error: "unauthorized" },
      { status: 401, headers: NO_STORE },
    );
  }

  const service = createServiceClient();

  const { data: prunedCount, error: pruneError } = await service.rpc("rpc_prune_rate_limits", {
    p_older_than_seconds: 86400,
  });
  if (pruneError) {
    return NextResponse.json(
      { ok: false, error: "prune_rate_limits_failed" },
      { status: 500, headers: NO_STORE },
    );
  }

  const { data: orphans, error: orphanError } = await service.rpc("rpc_list_orphan_wedding_files", {
    p_older_than_minutes: 60,
    p_limit: 200,
  });
  if (orphanError) {
    return NextResponse.json(
      { ok: false, error: "list_orphans_failed" },
      { status: 500, headers: NO_STORE },
    );
  }

  const orphanPaths = Array.isArray(orphans)
    ? orphans
        .map((row) => (typeof row.path === "string" ? row.path : null))
        .filter((value): value is string => value !== null)
    : [];

  let orphanFilesDeleted = 0;
  if (orphanPaths.length > 0) {
    const { error: removeError } = await service.storage.from("wedding-files").remove(orphanPaths);
    if (removeError) {
      return NextResponse.json(
        { ok: false, error: "remove_orphans_failed" },
        { status: 500, headers: NO_STORE },
      );
    }
    orphanFilesDeleted = orphanPaths.length;
  }

  const prunedRateLimits = typeof prunedCount === "number" ? prunedCount : 0;
  const { data: expiredClaimsRaw } = await service.rpc("rpc_expire_registry_claims");
  const expiredRegistryClaims = typeof expiredClaimsRaw === "number" ? expiredClaimsRaw : 0;

  await service.rpc("rpc_write_audit_log", {
    p_wedding_id: null,
    p_actor_type: "system",
    p_actor_id: "cron:maintenance",
    p_action: "cron.maintenance",
    p_entity_type: "system",
    p_entity_id: null,
    p_meta: {
      prunedRateLimits,
      orphanFilesFound: orphanPaths.length,
      orphanFilesDeleted,
      expiredRegistryClaims,
    },
  });

  return NextResponse.json(
    {
      ok: true,
      prunedRateLimits,
      orphanFilesFound: orphanPaths.length,
      orphanFilesDeleted,
      expiredRegistryClaims,
    },
    { status: 200, headers: NO_STORE },
  );
}
