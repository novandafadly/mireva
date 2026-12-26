import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const updateTag = vi.fn();
vi.mock("next/cache", () => ({ updateTag: (tag: string) => updateTag(tag) }));
const maybeSingle = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
  }),
}));

import { refreshPublicInvitation } from "./refresh";

describe("refreshPublicInvitation", () => {
  beforeEach(() => vi.clearAllMocks());

  it("menyegarkan tag undangan dengan slug huruf kecil", async () => {
    maybeSingle.mockResolvedValue({ data: { slug: "Rina-Dimas" } });
    await refreshPublicInvitation("w1");
    expect(updateTag).toHaveBeenCalledWith("invitation:rina-dimas");
  });

  it("tidak melakukan apa pun bila belum ada undangan", async () => {
    maybeSingle.mockResolvedValue({ data: null });
    await refreshPublicInvitation("w1");
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("tidak melempar galat bila pencarian gagal", async () => {
    maybeSingle.mockRejectedValue(new Error("down"));
    await expect(refreshPublicInvitation("w1")).resolves.toBeUndefined();
  });
});
