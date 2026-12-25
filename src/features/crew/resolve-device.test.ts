import { beforeEach, describe, expect, it, vi } from "vitest";

const mockLookup = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => mockLookup() }),
      }),
      update: () => ({ eq: async () => ({ error: null }) }),
    }),
  }),
}));

import { resolveCrewDevice } from "./auth";

const BEARER = `Bearer ${"a".repeat(43)}`;

describe("resolveCrewDevice: galat database bukan sesi dicabut", () => {
  beforeEach(() => mockLookup.mockReset());

  it("galat database menghasilkan unavailable (503 di route), bukan unauthorized", async () => {
    mockLookup.mockReturnValue({ data: null, error: { message: "connection reset" } });
    await expect(resolveCrewDevice(BEARER)).resolves.toEqual({ status: "unavailable" });
  });

  it("token tidak dikenal tetap unauthorized", async () => {
    mockLookup.mockReturnValue({ data: null, error: null });
    await expect(resolveCrewDevice(BEARER)).resolves.toEqual({ status: "unauthorized" });
    await expect(resolveCrewDevice(null)).resolves.toEqual({ status: "unauthorized" });
  });

  it("perangkat sah menghasilkan ok", async () => {
    mockLookup.mockReturnValue({
      data: {
        id: "d1",
        wedding_id: "w1",
        device_name: "HP kru",
        revoked_at: null,
        crew_access: { expires_at: "2999-01-01T00:00:00Z", revoked_at: null },
        weddings: { status: "active" },
      },
      error: null,
    });
    await expect(resolveCrewDevice(BEARER)).resolves.toEqual({
      status: "ok",
      device: { deviceId: "d1", deviceName: "HP kru", weddingId: "w1" },
    });
  });
});
