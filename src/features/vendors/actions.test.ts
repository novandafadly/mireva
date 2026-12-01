import { beforeEach, describe, expect, it, vi } from "vitest";

const callOrder: string[] = [];

const mockRequireUser = vi.fn();
const mockGetWeddingContext = vi.fn();
const mockRemoveObjects = vi.fn();
const mockRevalidatePath = vi.fn();
const mockRedirect = vi.fn();

const mockAttachmentPaths = [
  {
    path: "11111111-1111-4111-8111-111111111111/vendors/22222222-2222-4222-8222-222222222222/a.pdf",
  },
];

const mockSupabase = {
  from: vi.fn((table: string) => {
    if (table === "attachments") {
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              eq: async () => {
                callOrder.push("attachments.select");
                return { data: mockAttachmentPaths, error: null };
              },
            }),
          }),
        }),
      };
    }
    if (table === "vendors") {
      return {
        delete: () => ({
          eq: () => ({
            eq: () => ({
              select: async () => {
                callOrder.push("vendors.delete");
                return { data: [{ id: "22222222-2222-4222-8222-222222222222" }], error: null };
              },
            }),
          }),
        }),
      };
    }
    return {};
  }),
};

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));
vi.mock("next/navigation", () => ({
  redirect: (...args: unknown[]) => {
    mockRedirect(...args);
    throw new Error("NEXT_REDIRECT");
  },
}));
vi.mock("@/features/auth/session", () => ({
  requireUser: (...args: unknown[]) => mockRequireUser(...args),
}));
vi.mock("@/features/weddings/queries", () => ({
  getWeddingContext: (...args: unknown[]) => mockGetWeddingContext(...args),
}));
vi.mock("@/features/attachments/storage", () => ({
  removeObjects: async (...args: unknown[]) => {
    callOrder.push("storage.removeObjects");
    return mockRemoveObjects(...args);
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => mockSupabase,
}));

import { deleteVendor, selectOfferAndLinkBudget } from "./actions";

const WEDDING_ID = "11111111-1111-4111-8111-111111111111";
const VENDOR_ID = "22222222-2222-4222-8222-222222222222";
const OFFER_ID = "33333333-3333-4333-8333-333333333333";

describe("vendor server actions", () => {
  beforeEach(() => {
    callOrder.length = 0;
    vi.clearAllMocks();
    mockRequireUser.mockResolvedValue({ id: "user-1" });
  });

  it("deleteVendor menghapus objek Storage terkait SEBELUM menghapus baris DB", async () => {
    mockGetWeddingContext.mockResolvedValue({
      weddingId: WEDDING_ID,
      displayName: "Rina & Budi",
      status: "active",
      role: "owner",
      permissions: {},
      memberId: "member-1",
      weddingDate: null,
      timezone: "Asia/Jakarta",
    });

    await expect(deleteVendor(WEDDING_ID, VENDOR_ID, {})).rejects.toThrow("NEXT_REDIRECT");

    expect(callOrder).toEqual(["attachments.select", "storage.removeObjects", "vendors.delete"]);
    expect(mockRemoveObjects).toHaveBeenCalledWith(mockSupabase, [mockAttachmentPaths[0].path]);
  });

  it("selectOfferAndLinkBudget menolak kolaborator yang hanya punya vendors:edit", async () => {
    mockGetWeddingContext.mockResolvedValue({
      weddingId: WEDDING_ID,
      displayName: "Rina & Budi",
      status: "active",
      role: "collaborator",
      permissions: { vendors: "edit" },
      memberId: "member-2",
      weddingDate: null,
      timezone: "Asia/Jakarta",
    });

    const formData = new FormData();
    formData.set("offerId", OFFER_ID);
    formData.set("budgetItemId", "__new__");
    formData.set("newItemName", "Katering");

    const result = await selectOfferAndLinkBudget(WEDDING_ID, VENDOR_ID, {}, formData);
    expect(result).toEqual({ error: "forbidden" });
    expect(mockSupabase.from).not.toHaveBeenCalled();
  });
});
