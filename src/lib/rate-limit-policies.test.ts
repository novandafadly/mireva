import { describe, expect, it, vi } from "vitest";
import { RATE_LIMIT_POLICIES } from "./rate-limit";

vi.mock("server-only", () => ({}));

describe("batas tamu publik", () => {
  it("batas per IP cukup longgar untuk jaringan bersama di lokasi acara", () => {
    expect(RATE_LIMIT_POLICIES.publicRsvpIp.limit).toBeGreaterThanOrEqual(60);
    expect(RATE_LIMIT_POLICIES.publicRsvpIp.limit).toBeLessThanOrEqual(120);
    expect(RATE_LIMIT_POLICIES.publicOpenedIp.limit).toBeGreaterThanOrEqual(60);
    expect(RATE_LIMIT_POLICIES.publicOpenedIp.limit).toBeLessThanOrEqual(120);
  });

  it("batas per tautan tamu tetap ketat", () => {
    expect(RATE_LIMIT_POLICIES.publicRsvpToken.limit).toBe(5);
    expect(RATE_LIMIT_POLICIES.publicOpenedToken.limit).toBe(3);
  });
});
