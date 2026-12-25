import { beforeEach, describe, expect, it, vi } from "vitest";

const mockRequireUser = vi.fn();
const mockGetWeddingContext = vi.fn();
const mockGuard = vi.fn();
const mockInsert = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/features/auth/session", () => ({
  requireUser: (...args: unknown[]) => mockRequireUser(...args),
}));
vi.mock("@/features/weddings/queries", () => ({
  getWeddingContext: (...args: unknown[]) => mockGetWeddingContext(...args),
}));
vi.mock("@/lib/email", () => ({ getEmailSender: () => null }));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimits: vi.fn() }));
vi.mock("@/lib/site-url", () => ({ siteUrl: async () => "https://example.test" }));
vi.mock("./invite-limits", () => ({
  guardInviteCreation: (...args: unknown[]) => mockGuard(...args),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: () => ({
      insert: (...args: unknown[]) => mockInsert(...args),
    }),
  }),
}));

import { createInvite } from "./actions";

const WEDDING_ID = "11111111-1111-4111-8111-111111111111";

function form(entries: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.set(key, value);
  return data;
}

describe("createInvite izin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireUser.mockResolvedValue({ id: "user-1", email: "owner@example.test" });
    mockGetWeddingContext.mockResolvedValue({
      role: "owner",
      displayName: "Rina & Dimas",
      entitlements: { limits: {} },
    });
    mockGuard.mockResolvedValue(null);
    mockInsert.mockResolvedValue({ error: null });
  });

  it("menolak undangan panitia tanpa satu pun izin dan tidak menyimpan apa pun", async () => {
    const result = await createInvite(
      WEDDING_ID,
      {},
      form({ email: "panitia@example.test", role: "collaborator" }),
    );
    expect(result).toEqual({ error: "noPermissions" });
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("izin yang hanya berisi 'none' juga ditolak", async () => {
    const result = await createInvite(
      WEDDING_ID,
      {},
      form({ email: "panitia@example.test", role: "collaborator", perm_guests: "none" }),
    );
    expect(result).toEqual({ error: "noPermissions" });
  });
});
