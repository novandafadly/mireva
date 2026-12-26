import { describe, expect, it } from "vitest";
import { summarizeAttendance } from "./summary";

const sessions = [
  { id: "s1", name: "Akad" },
  { id: "s2", name: "Resepsi" },
];

describe("summarizeAttendance", () => {
  it("menghitung tamu yang check-in di dua sesi satu kali pada total", () => {
    const summary = summarizeAttendance(
      [
        { guestId: "g1", eventSessionId: "s1", paxActual: 2 },
        { guestId: "g1", eventSessionId: "s2", paxActual: 2 },
        { guestId: "g2", eventSessionId: "s2", paxActual: 3 },
      ],
      new Map([
        ["g1", 2],
        ["g2", 3],
      ]),
      sessions,
    );
    expect(summary.checkedInGuests).toBe(2);
    expect(summary.checkedInPax).toBe(5);
  });

  it("memberi rincian per sesi", () => {
    const summary = summarizeAttendance(
      [
        { guestId: "g1", eventSessionId: "s1", paxActual: 2 },
        { guestId: "g1", eventSessionId: "s2", paxActual: 1 },
        { guestId: "g2", eventSessionId: "s2", paxActual: 3 },
      ],
      new Map(),
      sessions,
    );
    expect(summary.perSession).toEqual([
      { sessionId: "s1", name: "Akad", guests: 1, pax: 2 },
      { sessionId: "s2", name: "Resepsi", guests: 2, pax: 4 },
    ]);
    expect(summary.checkedInPax).toBe(5);
  });

  it("memakai angka terbesar tamu lintas sesi pada total", () => {
    const summary = summarizeAttendance(
      [
        { guestId: "g1", eventSessionId: "s1", paxActual: 1 },
        { guestId: "g1", eventSessionId: "s2", paxActual: 4 },
      ],
      new Map([["g1", 4]]),
      sessions,
    );
    expect(summary.checkedInPax).toBe(4);
  });

  it("menghitung tamu melebihi kuota satu kali meski di dua sesi", () => {
    const summary = summarizeAttendance(
      [
        { guestId: "g1", eventSessionId: "s1", paxActual: 3 },
        { guestId: "g1", eventSessionId: "s2", paxActual: 3 },
        { guestId: "g2", eventSessionId: "s1", paxActual: 1 },
      ],
      new Map([
        ["g1", 2],
        ["g2", 2],
      ]),
      sessions,
    );
    expect(summary.overQuotaCount).toBe(1);
  });

  it("tanpa check-in: semua nol, sesi tetap terdaftar", () => {
    const summary = summarizeAttendance([], new Map(), sessions);
    expect(summary).toEqual({
      checkedInGuests: 0,
      checkedInPax: 0,
      overQuotaCount: 0,
      perSession: [
        { sessionId: "s1", name: "Akad", guests: 0, pax: 0 },
        { sessionId: "s2", name: "Resepsi", guests: 0, pax: 0 },
      ],
    });
  });
});
