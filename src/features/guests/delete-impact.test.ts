import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  counts: {} as Record<string, number | null>,
  deleted: [] as string[],
  audit: vi.fn(),
  afterFns: [] as (() => Promise<void> | void)[],
  context: { role: "owner", status: "active", permissions: {} } as unknown,
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/server", () => ({
  after: (fn: () => Promise<void> | void) => {
    mocks.afterFns.push(fn);
  },
}));
vi.mock("@/lib/audit", () => ({ writeAuditLog: mocks.audit }));
vi.mock("@/features/auth/session", () => ({
  requireUser: vi.fn().mockResolvedValue({ id: "user-1" }),
}));
vi.mock("@/features/weddings/queries", () => ({
  getWeddingContext: vi.fn(async () => mocks.context),
}));
vi.mock("@/features/invitation/refresh", () => ({ refreshPublicInvitation: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (table: string) => ({
      select: (_cols: string, opts?: { head?: boolean }) => {
        const chain = {
          eq: () => chain,
          then: (resolve: (value: unknown) => void) =>
            resolve(
              opts?.head
                ? {
                    count: mocks.counts[table] ?? 0,
                    error: mocks.counts[table] === null ? { message: "x" } : null,
                  }
                : { data: [], error: null },
            ),
        };
        return chain;
      },
      delete: () => {
        const chain = {
          eq: () => chain,
          select: () => {
            mocks.deleted.push(table);
            return Promise.resolve({ data: [{ id: "x" }], error: null });
          },
        };
        return chain;
      },
    }),
  }),
}));

import { deleteGuest, getGuestDeleteImpact, getSessionDeleteImpact } from "./actions";

const W = "11111111-1111-4111-8111-111111111111";
const G = "22222222-2222-4222-8222-222222222222";

describe("dampak penghapusan tamu dan sesi", () => {
  beforeEach(() => {
    mocks.counts = {};
    mocks.deleted = [];
    mocks.afterFns = [];
    mocks.audit.mockClear();
    mocks.context = { role: "owner", status: "active", permissions: {} };
  });

  it("melaporkan jumlah RSVP dan check-in tamu", async () => {
    mocks.counts = { rsvps: 3, checkins: 1 };
    expect(await getGuestDeleteImpact(W, G)).toEqual({ impact: { rsvps: 3, checkins: 1 } });
  });

  it("melaporkan jumlah tamu terundang untuk sesi", async () => {
    mocks.counts = { rsvps: 5, checkins: 2, guest_sessions: 40 };
    expect(await getSessionDeleteImpact(W, G)).toEqual({
      impact: { rsvps: 5, checkins: 2, invited: 40 },
    });
  });

  it("tidak menebak bila hitungan gagal dibaca", async () => {
    mocks.counts = { rsvps: null, checkins: 0 };
    expect(await getGuestDeleteImpact(W, G)).toEqual({ error: "unknown" });
  });

  it("menghapus tamu lalu mencatat audit dengan jumlah yang ikut hilang", async () => {
    mocks.counts = { rsvps: 2, checkins: 1 };
    await expect(deleteGuest(W, G, {})).resolves.toEqual({ saved: true });
    for (const fn of mocks.afterFns) await fn();
    expect(mocks.audit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "guest.deleted",
        entityId: G,
        meta: { rsvps: 2, checkins: 1 },
      }),
    );
  });

  const collaborator = (permissions: Record<string, string>) => ({
    role: "collaborator",
    status: "active",
    permissions,
  });

  it("anggota tanpa akses hari H tidak melihat 0 palsu: check-in null, bukan 0", async () => {
    mocks.context = collaborator({ guests: "edit" });
    mocks.counts = { rsvps: 3, checkins: 7 };
    expect(await getGuestDeleteImpact(W, G)).toEqual({ impact: { rsvps: 3, checkins: null } });
  });

  it("sesi: anggota tanpa akses hari H juga mendapat check-in null", async () => {
    mocks.context = collaborator({ guests: "edit" });
    mocks.counts = { rsvps: 1, checkins: 9, guest_sessions: 4 };
    expect(await getSessionDeleteImpact(W, G)).toEqual({
      impact: { rsvps: 1, checkins: null, invited: 4 },
    });
  });

  it("anggota dengan akses lihat hari H melihat jumlah yang benar", async () => {
    mocks.context = collaborator({ guests: "edit", event_day: "view" });
    mocks.counts = { rsvps: 3, checkins: 7 };
    expect(await getGuestDeleteImpact(W, G)).toEqual({ impact: { rsvps: 3, checkins: 7 } });
  });

  it("tanpa izin ubah tamu, dampak tidak dibuka", async () => {
    mocks.context = collaborator({ guests: "view", event_day: "view" });
    expect(await getGuestDeleteImpact(W, G)).toEqual({ error: "forbidden" });
    expect(await getSessionDeleteImpact(W, G)).toEqual({ error: "forbidden" });
  });

  it("audit mencatat null untuk check-in yang tidak bisa dihitung, bukan 0", async () => {
    mocks.context = collaborator({ guests: "edit" });
    mocks.counts = { rsvps: 2, checkins: 5 };
    await deleteGuest(W, G, {});
    for (const fn of mocks.afterFns) await fn();
    expect(mocks.audit).toHaveBeenCalledWith(
      expect.objectContaining({ meta: { rsvps: 2, checkins: null } }),
    );
  });
});
