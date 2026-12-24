import { describe, expect, it } from "vitest";
import { computeEndClock, detectRundownConflicts } from "./overlap";

describe("computeEndClock", () => {
  it("menghitung jam selesai dalam zona waktu wedding", () => {
    expect(computeEndClock("2027-06-12T01:00:00.000Z", 90, "Asia/Jakarta")).toBe("09.30 WIB");
    expect(computeEndClock("2027-06-12T01:00:00.000Z", null, "Asia/Jakarta")).toBeNull();
    expect(computeEndClock(null, 60, "Asia/Jakarta")).toBeNull();
  });
});

describe("detectRundownConflicts", () => {
  it("menandai dua acara yang bertabrakan waktunya namun membiarkan yang berurutan tepat", () => {
    const conflicts = detectRundownConflicts([
      { id: "a", startsAt: "2027-06-12T01:00:00.000Z", durationMin: 60 }, // 08:00–09:00
      { id: "b", startsAt: "2027-06-12T01:45:00.000Z", durationMin: 30 }, // 08:45–09:15 (bentrok dgn a)
      { id: "c", startsAt: "2027-06-12T02:15:00.000Z", durationMin: 30 }, // 09:15–09:45 (tepat setelah b)
    ]);
    expect([...conflicts].sort()).toEqual(["a", "b"]);
  });
});
