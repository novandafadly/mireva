import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ error: null as { message: string } | null }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/audit", () => ({ writeAuditLog: vi.fn() }));
vi.mock("@/features/auth/session", () => ({
  requireUser: vi.fn().mockResolvedValue({ id: "user-1" }),
}));
vi.mock("@/lib/supabase/server", () => {
  const result = () => ({ data: [], error: db.error });
  const chain = (): Record<string, unknown> => {
    const c: Record<string, unknown> = {};
    for (const name of ["delete", "update", "eq", "select"]) c[name] = () => c;
    c.then = (resolve: (value: unknown) => unknown) => resolve(result());
    return c;
  };
  return {
    createClient: async () => ({ from: () => chain(), rpc: async () => result() }),
  };
});

import { importCustomTemplateToChecklist } from "@/features/customs/actions";
import { revokeInvite } from "@/features/members/actions";
import { cancelRegistryClaim, confirmRegistryClaim, deleteRegistryItem } from "./actions";

const W = "11111111-1111-4111-8111-111111111111";
const ID = "22222222-2222-4222-8222-222222222222";

describe("aksi yang tidak boleh tampak berhasil saat basis data galat", () => {
  beforeEach(() => {
    db.error = null;
  });

  it("sukses tetap selesai tanpa galat", async () => {
    await expect(deleteRegistryItem(W, ID)).resolves.toBeUndefined();
    await expect(confirmRegistryClaim(W, ID)).resolves.toBeUndefined();
    await expect(cancelRegistryClaim(W, ID)).resolves.toBeUndefined();
    await expect(importCustomTemplateToChecklist(W, "sunda")).resolves.toBeUndefined();
    await expect(revokeInvite(W, ID)).resolves.toBeUndefined();
  });

  it("galat basis data menghentikan aksi dengan pesan, bukan diam", async () => {
    db.error = { message: "boom" };
    await expect(deleteRegistryItem(W, ID)).rejects.toThrow("Gagal menghapus item wishlist");
    await expect(confirmRegistryClaim(W, ID)).rejects.toThrow("Gagal mengonfirmasi klaim");
    await expect(cancelRegistryClaim(W, ID)).rejects.toThrow("Gagal membatalkan klaim");
    await expect(importCustomTemplateToChecklist(W, "sunda")).rejects.toThrow(
      "Gagal mengimpor templat adat",
    );
    await expect(revokeInvite(W, ID)).rejects.toThrow("Gagal mencabut undangan");
  });
});
