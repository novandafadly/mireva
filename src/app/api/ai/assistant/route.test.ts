import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));

const getUserMock = vi.fn();
const contextMock = vi.fn();
const rateMock = vi.fn();
const replyMock = vi.fn();
const tableCalls: string[] = [];
const inserts: { table: string; row: unknown }[] = [];

function builder(table: string) {
  const state: { result: unknown } = { result: { data: [], error: null } };
  const api: Record<string, unknown> = {};
  for (const method of ["select", "eq", "order", "limit"]) api[method] = () => api;
  api.maybeSingle = () => Promise.resolve({ data: { id: "t1" }, error: null });
  api.single = () => Promise.resolve({ data: { id: `${table}-id` }, error: null });
  api.insert = (row: unknown) => {
    inserts.push({ table, row });
    return api;
  };
  api.then = (resolve: (value: unknown) => void) => resolve(state.result);
  return api;
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: getUserMock },
    from: (table: string) => {
      tableCalls.push(table);
      return builder(table);
    },
  }),
}));
vi.mock("@/features/weddings/queries", () => ({
  getWeddingContext: (...args: unknown[]) => contextMock(...args),
}));
vi.mock("@/lib/rate-limit", async () => {
  const actual = await vi.importActual<typeof import("@/lib/rate-limit")>("@/lib/rate-limit");
  return { ...actual, checkRateLimits: (...args: unknown[]) => rateMock(...args) };
});
vi.mock("@/lib/ai/assistant", async () => {
  const actual = await vi.importActual<typeof import("@/lib/ai/assistant")>("@/lib/ai/assistant");
  return { ...actual, getAssistantProvider: () => ({ name: "t", reply: replyMock }) };
});

import { POST } from "./route";

const wedding = "11111111-1111-4111-8111-111111111111";
const baseContext = {
  id: wedding,
  displayName: "Rina & Dimas",
  status: "active",
  entitlements: { limits: { "ai.monthly_tokens": 500000 } },
  role: "collaborator",
  permissions: { planning: "view" },
  memberId: "m1",
};

function req(body: unknown) {
  return new Request("http://localhost/api/ai/assistant", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }) as unknown as NextRequest;
}

describe("POST /api/ai/assistant", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    tableCalls.length = 0;
    inserts.length = 0;
    getUserMock.mockResolvedValue({ data: { user: { id: "u1" } } });
    contextMock.mockResolvedValue(baseContext);
    rateMock.mockResolvedValue({
      allowed: true,
      currentCount: 1,
      resetAt: null,
      retryAfterSeconds: 0,
    });
    replyMock.mockResolvedValue({
      provider: "t",
      tokens: 500,
      reply: {
        answer: "Siap.",
        actions: [{ kind: "add_checklist_item", title: "Survei", stage: "m6" }],
      },
    });
  });

  it("returns 503 ai_unavailable in production without an API key, before touching the database", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    try {
      const response = await POST(
        new Request("http://localhost/api/ai/assistant", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ weddingId: wedding, message: "halo" }),
        }) as unknown as NextRequest,
      );
      expect(response.status).toBe(503);
      expect(await response.json()).toMatchObject({ ok: false, error: "ai_unavailable" });
      expect(getUserMock).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("requires a signed-in user and planning access", async () => {
    getUserMock.mockResolvedValueOnce({ data: { user: null } });
    expect((await POST(req({ weddingId: wedding, message: "hai" }))).status).toBe(401);
    contextMock.mockResolvedValueOnce({ ...baseContext, permissions: {}, role: "collaborator" });
    expect((await POST(req({ weddingId: wedding, message: "hai" }))).status).toBe(403);
    expect(replyMock).not.toHaveBeenCalled();
  });

  it("does not load budget or guest data for a collaborator without those permissions", async () => {
    const res = await POST(req({ weddingId: wedding, message: "apa yang harus dilakukan?" }));
    expect(res.status).toBe(200);
    expect(tableCalls).toContain("checklist_items");
    expect(tableCalls).not.toContain("budget_items");
    expect(tableCalls).not.toContain("guests");
  });

  it("stores proposals as pending actions and never writes checklist items itself", async () => {
    const res = await POST(req({ weddingId: wedding, message: "tambah checklist Survei" }));
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.actions).toHaveLength(1);
    expect(inserts.some((entry) => entry.table === "ai_actions")).toBe(true);
    expect(inserts.some((entry) => entry.table === "checklist_items")).toBe(false);
  });

  it("rejects when the plan has no AI tokens or the quota is spent", async () => {
    contextMock.mockResolvedValueOnce({
      ...baseContext,
      entitlements: { limits: { "ai.monthly_tokens": 0 } },
    });
    expect((await POST(req({ weddingId: wedding, message: "hai" }))).status).toBe(403);
    expect(replyMock).not.toHaveBeenCalled();
  });

  it("rate limits per user and rejects oversized or malformed input", async () => {
    rateMock.mockResolvedValueOnce({
      allowed: false,
      currentCount: 11,
      resetAt: null,
      retryAfterSeconds: 30,
    });
    const limited = await POST(req({ weddingId: wedding, message: "hai" }));
    expect(limited.status).toBe(429);
    expect(rateMock).toHaveBeenCalledWith([
      expect.objectContaining({ key: "ai:assistant:user:u1", limit: 10 }),
    ]);
    expect((await POST(req({ weddingId: wedding, message: "x".repeat(1001) }))).status).toBe(400);
    expect((await POST(req({ weddingId: "bukan-uuid", message: "hai" }))).status).toBe(400);
  });

  it("returns a generic error when the provider fails (no prompt content leaks)", async () => {
    replyMock.mockRejectedValueOnce(new Error("secret prompt body"));
    const res = await POST(req({ weddingId: wedding, message: "hai" }));
    expect(res.status).toBe(502);
    expect(JSON.stringify(await res.json())).not.toContain("secret");
  });

  it("has no service_role path to wedding data", () => {
    const source = readFileSync("src/app/api/ai/assistant/route.ts", "utf8");
    expect(source).not.toContain("supabase/service");
    expect(source).not.toContain("createServiceClient");
  });
});
