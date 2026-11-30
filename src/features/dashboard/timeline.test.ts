import { describe, expect, it } from "vitest";
import { countdownTimeline } from "./timeline";

describe("countdownTimeline", () => {
  it("menempatkan tahap dan hari ini seperti desain (H-112)", () => {
    const { stages, today } = countdownTimeline("2027-03-14", "2026-11-22");
    expect(stages.map((p) => p.toFixed(2))).toEqual(["0.00", "25.21", "50.41", "75.34", "100.00"]);
    expect(today.toFixed(2)).toBe("69.32");
  });

  it("menjepit hari ini ke ujung garis waktu", () => {
    expect(countdownTimeline("2027-03-14", "2025-01-01").today).toBe(0);
    expect(countdownTimeline("2027-03-14", "2028-01-01").today).toBe(100);
  });

  it("menjepit hari ke akhir bulan (31 Mei dikurangi 3 bulan)", () => {
    const { stages } = countdownTimeline("2027-05-31", "2027-01-01");
    expect(stages[3]).toBeGreaterThan(stages[2]!);
  });
});
