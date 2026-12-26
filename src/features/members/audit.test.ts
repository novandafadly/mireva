import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  audit: vi.fn(),
  afterFns: [] as (() => Promise<void> | void)[],
  rows: [{ id: "row-1" }] as { id: string }[],
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/server", () => ({
  after: (fn: () => Promise<void> | void) => {
    mocks.afterFns.push(fn);
  },
}));
vi.mock("@/lib/audit", () => ({ writeAuditLog: mocks.audit }));
vi.mock("@/features/auth/session", () => ({
  requireUser: vi.fn().mockResolvedValue({ id: "user-1", email: "owner@example.test" }),
}));
vi.mock("@/features/weddings/queries", () => ({ getWeddingContext: vi.fn() }));
vi.mock("@/lib/email", () => ({ getEmailSender: () => null }));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimits: vi.fn() }));
vi.mock("@/lib/site-url", () => ({ siteUrl: async () => "https://example.test" }));
vi.mock("@/lib/supabase/server", () => {
  const chain = () => {
    const c: Record<string, unknown> = {};
    c.eq = () => c;
    c.select = () => Promise.resolve({ data: mocks.rows, error: null });
    return c;
  };
  return {
    createClient: async () => ({
      from: () => ({ update: chain, delete: chain }),
    }),
  };
});

import { revokeCrewAccess, revokeCrewDevice } from "@/features/event-day/actions";
import { removeMember, revokeInvite, updateMemberPermissions } from "./actions";

const W = "11111111-1111-4111-8111-111111111111";
const ID = "22222222-2222-4222-8222-222222222222";

async function flush() {
  for (const fn of mocks.afterFns.splice(0)) await fn();
}

describe("jejak audit anggota dan akses kru", () => {
  beforeEach(() => {
    mocks.audit.mockClear();
    mocks.afterFns.length = 0;
    mocks.rows = [{ id: "row-1" }];
  });

  it("mencatat anggota dihapus", async () => {
    await removeMember(W, ID, {});
    await flush();
    expect(mocks.audit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "member.removed", entityId: ID, actorId: "user-1" }),
    );
  });

  it("mencatat perubahan izin tanpa isi izin", async () => {
    const form = new FormData();
    form.set("perm_guests", "edit");
    await updateMemberPermissions(W, ID, {}, form);
    await flush();
    expect(mocks.audit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "member.permissions_changed",
        meta: { modules: 1 },
      }),
    );
  });

  it("mencatat undangan dicabut hanya bila ada baris yang berubah", async () => {
    await revokeInvite(W, ID);
    await flush();
    expect(mocks.audit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "member.invite_revoked" }),
    );

    mocks.audit.mockClear();
    mocks.rows = [];
    await revokeInvite(W, ID);
    await flush();
    expect(mocks.audit).not.toHaveBeenCalled();
  });

  it("mencatat akses dan perangkat kru dicabut", async () => {
    await revokeCrewAccess(W, ID, {});
    await revokeCrewDevice(W, ID, {});
    await flush();
    const actions = mocks.audit.mock.calls.map((call) => (call[0] as { action: string }).action);
    expect(actions).toEqual(["crew_access.revoked", "crew_device.revoked"]);
  });

  it("tidak mencatat bila perubahan ditolak (nol baris)", async () => {
    mocks.rows = [];
    await removeMember(W, ID, {});
    await flush();
    expect(mocks.audit).not.toHaveBeenCalled();
  });
});
