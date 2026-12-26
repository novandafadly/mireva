import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCheckRateLimit = vi.fn();
const mockVerifyPin = vi.fn();
const mockAccessRow = vi.fn();
const mockUpdateAccess = vi.fn();
const mockInsertDevice = vi.fn();
const mockSessions = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("@/lib/rate-limit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/rate-limit")>();
  return {
    ...actual,
    checkRateLimit: (...args: unknown[]) => mockCheckRateLimit(...args),
  };
});
vi.mock("@/lib/tokens", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/tokens")>();
  return {
    ...actual,
    verifyPin: (...args: unknown[]) => mockVerifyPin(...args),
  };
});
vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: () => ({
    from: (table: string) => {
      if (table === "crew_access") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: mockAccessRow(), error: null }),
            }),
          }),
          update: (payload: unknown) => ({
            eq: async () => {
              mockUpdateAccess(payload);
              return { error: null };
            },
          }),
        };
      }
      if (table === "crew_devices") {
        return {
          insert: (payload: unknown) => ({
            select: () => ({
              single: async () => {
                mockInsertDevice(payload);
                return { data: { id: "dev-1" }, error: null };
              },
            }),
          }),
        };
      }
      if (table === "event_sessions") {
        return {
          select: () => ({
            eq: () => ({
              order: async () => ({ data: mockSessions(), error: null }),
            }),
          }),
        };
      }
      return {};
    },
  }),
}));

import { authenticateCrewSession, LOCKOUT_MINUTES } from "./auth";

const NOW = new Date("2027-06-12T08:00:00Z");

function baseAccess(overrides: Record<string, unknown> = {}) {
  return {
    id: "acc-1",
    wedding_id: "wed-1",
    pin_hash: "scrypt$salt$key",
    expires_at: "2027-06-14T00:00:00Z",
    revoked_at: null,
    failed_attempts: 0,
    locked_until: null,
    weddings: { id: "wed-1", display_name: "Rina & Budi", status: "active" },
    ...overrides,
  };
}

describe("authenticateCrewSession (PIN lockout & pre-scrypt rate limit)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckRateLimit.mockResolvedValue({
      allowed: true,
      currentCount: 1,
      resetAt: null,
      retryAfterSeconds: 60,
    });
    mockSessions.mockReturnValue([{ id: "sess-1", name: "Resepsi", kind: "resepsi" }]);
  });

  it("tidak memanggil scrypt (verifyPin) saat rate limit IP terlampaui", async () => {
    mockCheckRateLimit.mockResolvedValueOnce({
      allowed: false,
      currentCount: 11,
      resetAt: null,
      retryAfterSeconds: 45,
    });

    const result = await authenticateCrewSession({
      token: "t".repeat(22),
      pin: "123456",
      deviceName: "HP 1",
      ip: "203.0.113.1",
      now: NOW,
    });

    expect(result).toEqual({ ok: false, error: "rate_limited", retryAfterSeconds: 45 });
    expect(mockVerifyPin).not.toHaveBeenCalled();
  });

  it("mengunci akses selama 15 menit pada percobaan PIN salah ke-5", async () => {
    mockAccessRow.mockReturnValueOnce(baseAccess({ failed_attempts: 4 }));
    mockVerifyPin.mockResolvedValueOnce(false);

    const result = await authenticateCrewSession({
      token: "t".repeat(22),
      pin: "000000",
      deviceName: "HP 1",
      ip: "203.0.113.1",
      now: NOW,
    });

    const expectedLock = new Date(NOW.getTime() + LOCKOUT_MINUTES * 60_000).toISOString();
    expect(result).toEqual({ ok: false, error: "locked", lockedUntil: expectedLock });
    expect(mockUpdateAccess).toHaveBeenCalledWith({
      failed_attempts: 5,
      locked_until: expectedLock,
    });
  });

  it("hitungan salah kembali nol setelah masa kunci lewat: satu salah lagi tidak langsung mengunci", async () => {
    mockAccessRow.mockReturnValueOnce(
      baseAccess({ failed_attempts: 5, locked_until: "2027-06-12T07:00:00Z" }),
    );
    mockVerifyPin.mockResolvedValueOnce(false);

    const result = await authenticateCrewSession({
      token: "t".repeat(22),
      pin: "000000",
      deviceName: "HP 1",
      ip: "203.0.113.1",
      now: NOW,
    });

    expect(result).toEqual({ ok: false, error: "invalid_pin" });
    expect(mockUpdateAccess).toHaveBeenCalledWith({ failed_attempts: 1, locked_until: null });
  });

  it("masih terkunci bila masa kunci belum lewat", async () => {
    mockAccessRow.mockReturnValueOnce(
      baseAccess({ failed_attempts: 5, locked_until: "2027-06-12T08:10:00Z" }),
    );

    const result = await authenticateCrewSession({
      token: "t".repeat(22),
      pin: "123456",
      deviceName: "HP 1",
      ip: "203.0.113.1",
      now: NOW,
    });

    expect(result).toEqual({ ok: false, error: "locked", lockedUntil: "2027-06-12T08:10:00Z" });
    expect(mockVerifyPin).not.toHaveBeenCalled();
  });

  it("mereset failed_attempts & locked_until dan menerbitkan sesi perangkat saat PIN benar", async () => {
    mockAccessRow.mockReturnValueOnce(baseAccess({ failed_attempts: 3 }));
    mockVerifyPin.mockResolvedValueOnce(true);

    const result = await authenticateCrewSession({
      token: "t".repeat(22),
      pin: "654321",
      deviceName: "Meja Depan",
      ip: "203.0.113.1",
      now: NOW,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.deviceId).toBe("dev-1");
      expect(result.sessionToken).toHaveLength(22);
    }
    expect(mockUpdateAccess).toHaveBeenCalledWith({
      failed_attempts: 0,
      locked_until: null,
    });
    expect(mockInsertDevice).toHaveBeenCalledTimes(1);
  });

  it("menolak link kedaluwarsa (expires_at lewat) tanpa menjalankan verifyPin", async () => {
    mockAccessRow.mockReturnValueOnce(baseAccess({ expires_at: "2027-06-11T23:59:59Z" }));

    const result = await authenticateCrewSession({
      token: "t".repeat(22),
      pin: "654321",
      deviceName: "HP 1",
      ip: "203.0.113.1",
      now: NOW,
    });

    expect(result).toEqual({ ok: false, error: "expired" });
    expect(mockVerifyPin).not.toHaveBeenCalled();
  });

  it("menolak link yang sudah dicabut (revoked_at) tanpa menjalankan verifyPin", async () => {
    mockAccessRow.mockReturnValueOnce(baseAccess({ revoked_at: "2027-06-12T07:00:00Z" }));

    const result = await authenticateCrewSession({
      token: "t".repeat(22),
      pin: "654321",
      deviceName: "HP 1",
      ip: "203.0.113.1",
      now: NOW,
    });

    expect(result).toEqual({ ok: false, error: "revoked" });
    expect(mockVerifyPin).not.toHaveBeenCalled();
  });
});
