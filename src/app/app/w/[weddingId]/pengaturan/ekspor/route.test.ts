import { beforeEach, describe, expect, it, vi } from "vitest";
import { WEDDING_EXPORT_TABLES } from "@/features/weddings/export";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  writeAuditLog: vi.fn(),
}));

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return {
    ...actual,
    after: (fn: () => void | Promise<void>) => {
      void fn();
    },
  };
});

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));

vi.mock("@/lib/audit", () => ({
  writeAuditLog: mocks.writeAuditLog,
}));

import { GET } from "./route";

const WEDDING_ID = "11111111-1111-4111-8111-111111111111";

function buildMockSupabase(opts: { role?: string | null; queriedTables: string[] }) {
  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: "user-1" } },
      }),
    },
    from: vi.fn((table: string) => {
      opts.queriedTables.push(table);
      if (table === "wedding_members") {
        return {
          select: vi.fn((cols: string) => {
            if (cols === "role") {
              return {
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue({
                      data: opts.role ? { role: opts.role } : null,
                    }),
                  }),
                }),
              };
            }
            return {
              eq: vi.fn().mockResolvedValue({
                data: [{ id: "m-1", role: "owner" }],
              }),
            };
          }),
        };
      }
      if (table === "weddings") {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { id: WEDDING_ID, display_name: "Rina & Dimas" },
              }),
            }),
          }),
        };
      }
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({
            data: [{ id: `${table}-1`, wedding_id: WEDDING_ID }],
          }),
        }),
      };
    }),
  };
}

describe("GET /app/w/[weddingId]/pengaturan/ekspor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("menolak non-owner dengan 403", async () => {
    const queriedTables: string[] = [];
    mocks.createClient.mockResolvedValue(
      buildMockSupabase({ role: "collaborator", queriedTables }),
    );
    const res = await GET(new Request(`http://localhost/app/w/${WEDDING_ID}/pengaturan/ekspor`), {
      params: Promise.resolve({ weddingId: WEDDING_ID }),
    });
    expect(res.status).toBe(403);
  });

  it("mengekspor seluruh tabel WEDDING_EXPORT_TABLES (Phase 1–3) dalam bundel JSON untuk owner", async () => {
    const queriedTables: string[] = [];
    mocks.createClient.mockResolvedValue(buildMockSupabase({ role: "owner", queriedTables }));

    const res = await GET(
      new Request(`http://localhost/app/w/${WEDDING_ID}/pengaturan/ekspor?format=json`),
      { params: Promise.resolve({ weddingId: WEDDING_ID }) },
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    const body = (await res.json()) as {
      schemaVersion: number;
      tables: Record<string, unknown[]>;
    };

    expect(body.schemaVersion).toBe(1);
    expect(Object.keys(body.tables).sort()).toEqual([...WEDDING_EXPORT_TABLES].sort());
    expect(body.tables.album_photos).toHaveLength(1);
    expect(body.tables.orders).toHaveLength(1);
    expect(body.tables.ai_threads).toHaveLength(1);
    expect(body.tables.registry_items).toHaveLength(1);
  });
});
