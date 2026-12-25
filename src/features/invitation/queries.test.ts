import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheTag: vi.fn(), cacheLife: vi.fn() }));

const fromMock = vi.fn();
const rpcMock = vi.fn();
vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({ from: fromMock, rpc: rpcMock }),
}));

import { getCachedPublicInvitation } from "./queries";

function table(result: { data: unknown; error: unknown }) {
  const node: Record<string, unknown> = {};
  for (const method of ["select", "eq", "order", "limit"]) node[method] = () => node;
  node.maybeSingle = () => Promise.resolve(result);
  node.then = (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve);
  return node;
}

describe("getCachedPublicInvitation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rpcMock.mockResolvedValue({ data: [], error: null });
  });

  it("throws when the database fails instead of caching a null result", async () => {
    fromMock.mockReturnValue(table({ data: null, error: { message: "connection refused" } }));
    await expect(getCachedPublicInvitation("rina-dimas")).rejects.toThrow();
  });

  it("returns null for a slug that does not exist", async () => {
    fromMock.mockReturnValue(table({ data: null, error: null }));
    await expect(getCachedPublicInvitation("tidak-ada")).resolves.toBeNull();
  });

  it("falls back to a map search when the owner left the map link empty", async () => {
    fromMock.mockImplementation((name: string) => {
      if (name === "invitations") {
        return table({
          data: {
            wedding_id: "w1",
            slug: "rina-dimas",
            template_key: "minimalis-modern",
            status: "published",
            theme: {},
            sections: [],
            rsvp_deadline: null,
            weddings: {
              id: "w1",
              display_name: "Rina & Dimas",
              partner_a_name: "Rina",
              partner_b_name: "Dimas",
              date_start: "2027-03-10",
              timezone: "Asia/Jakarta",
              status: "active",
              limits: {},
            },
          },
          error: null,
        });
      }
      if (name === "event_sessions") {
        return table({
          data: [
            {
              id: "s1",
              kind: "akad",
              name: "Akad",
              starts_at: null,
              ends_at: null,
              venue_name: "Gedung A",
              venue_address: "Jl. Mawar 1",
              maps_url: "",
            },
          ],
          error: null,
        });
      }
      return table({ data: [], error: null });
    });
    const data = await getCachedPublicInvitation("rina-dimas");
    expect(data?.sessions[0]?.mapsUrl).toContain("google.com/maps/search");
    expect(data?.sessions[0]?.mapsUrl).toContain(encodeURIComponent("Gedung A, Jl. Mawar 1"));
  });
});
