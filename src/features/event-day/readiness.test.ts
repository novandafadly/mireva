import { describe, expect, it } from "vitest";
import { computeEventDayReadiness } from "./readiness";

describe("computeEventDayReadiness", () => {
  it("menghitung skor kesiapan H-1 dan menandai item yang belum lengkap", () => {
    const partial = computeEventDayReadiness({
      sessionCount: 2,
      rundownCount: 0,
      guestCount: 120,
      invitationPublished: true,
      activeCrewLinks: 0,
      overduePayments: 1,
    });

    expect(partial.totalCount).toBe(6);
    expect(partial.readyCount).toBe(3);
    expect(partial.percent).toBe(50);
    expect(partial.items.find((i) => i.key === "crew")?.ready).toBe(false);
    expect(partial.items.find((i) => i.key === "payments")?.ready).toBe(false);

    const full = computeEventDayReadiness({
      sessionCount: 2,
      rundownCount: 8,
      guestCount: 120,
      invitationPublished: true,
      activeCrewLinks: 1,
      overduePayments: 0,
    });
    expect(full.readyCount).toBe(6);
    expect(full.percent).toBe(100);
  });
});
