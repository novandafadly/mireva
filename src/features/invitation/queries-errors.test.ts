import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  invitation: { data: null as unknown, error: null as unknown },
  sessions: { data: [] as unknown[], error: null as unknown },
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const name of ["select", "eq", "order", "limit"]) chain[name] = () => chain;
      chain.maybeSingle = async () => db.invitation;
      chain.then = (resolve: (value: unknown) => unknown) =>
        resolve(table === "event_sessions" ? db.sessions : { data: [], error: null });
      return chain;
    },
    rpc: async () => ({ data: [], error: null }),
  }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { getCachedPublicInvitation } from "./queries";

const published = {
  wedding_id: "w1",
  slug: "rina-dimas",
  template_key: "kertas-klasik",
  status: "published",
  theme: {},
  sections: [],
  rsvp_deadline: null,
  weddings: {
    id: "w1",
    display_name: "Rina & Dimas",
    partner_a_name: "Rina",
    partner_b_name: "Dimas",
    date_start: null,
    timezone: "Asia/Jakarta",
    status: "active",
    limits: {},
  },
};

describe("undangan publik: galat sesaat tidak boleh masuk cache sebagai kosong", () => {
  beforeEach(() => {
    db.invitation = { data: published, error: null };
    db.sessions = { data: [], error: null };
  });

  it("galat membaca undangan dilempar, bukan dikembalikan null", async () => {
    db.invitation = { data: null, error: { message: "timeout" } };
    await expect(getCachedPublicInvitation("rina-dimas")).rejects.toThrow(
      "invitation_query_failed",
    );
  });

  it("galat membaca jadwal dilempar, bukan jadwal kosong", async () => {
    db.sessions = { data: [], error: { message: "timeout" } };
    await expect(getCachedPublicInvitation("rina-dimas")).rejects.toThrow(
      "invitation_query_failed",
    );
  });

  it("undangan yang memang tidak ada tetap null, dan yang ada tetap terbaca", async () => {
    db.invitation = { data: null, error: null };
    await expect(getCachedPublicInvitation("tidak-ada")).resolves.toBeNull();
    db.invitation = { data: published, error: null };
    await expect(getCachedPublicInvitation("rina-dimas")).resolves.toMatchObject({
      slug: "rina-dimas",
    });
  });
});
