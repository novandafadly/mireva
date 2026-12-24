import { describe, expect, it } from "vitest";
import {
  filterLocalGuests,
  flushOfflineQueue,
  isInvitedToSession,
  mergeDeltaGuests,
  sessionProgress,
  type CrewCachedGuest,
  type QueuedCheckinOp,
} from "./sync";

function makeGuest(overrides: Partial<CrewCachedGuest> = {}): CrewCachedGuest {
  return {
    id: "g-1",
    name: "Budi Santoso",
    nameNormalized: "budi santoso",
    category: "vip",
    side: "groom",
    paxQuota: 2,
    notes: "Meja 1",
    qrToken: "qr-budi",
    sessionIds: ["s-1"],
    checkedInSessionIds: [],
    ...overrides,
  };
}

describe("Crew offline sync (antrean 50 item & delta merge)", () => {
  it("menyinkronkan antrean offline 50 item tanpa duplikat dan mengosongkan antrean", async () => {
    const seenOps = new Set<string>();
    const queue: QueuedCheckinOp[] = Array.from({ length: 50 }, (_, i) => ({
      clientOpId: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
      eventSessionId: "11111111-1111-4111-8111-111111111111",
      method: "qr",
      qrToken: `qr-${i + 1}`,
      paxActual: 2,
      checkedInAt: new Date().toISOString(),
    }));

    const first = await flushOfflineQueue(queue, async (batch) =>
      batch.map((op) => {
        const duplicate = seenOps.has(op.clientOpId);
        seenOps.add(op.clientOpId);
        return {
          clientOpId: op.clientOpId,
          status: duplicate ? "idempotent" : "checked_in",
        };
      }),
    );

    expect(first.remaining).toHaveLength(0);
    expect(first.results).toHaveLength(50);
    expect(seenOps.size).toBe(50);
  });

  it("menggabungkan delta check-in dari perangkat kedua ke daftar tamu lokal", () => {
    const local: CrewCachedGuest[] = [makeGuest()];

    const merged = mergeDeltaGuests(local, [], [{ guestId: "g-1", eventSessionId: "s-1" }]);
    expect(merged[0]?.checkedInSessionIds).toEqual(["s-1"]);
    expect(filterLocalGuests(merged, "santoso")).toHaveLength(1);
    expect(filterLocalGuests(merged, "tidak-ada")).toHaveLength(0);
  });

  it("menghapus check-in yang dibatalkan (void) dari cache lokal kecuali ada check-in aktif baru", () => {
    const local: CrewCachedGuest[] = [
      makeGuest({ id: "g-1", checkedInSessionIds: ["s-1", "s-2"] }),
      makeGuest({
        id: "g-2",
        name: "Siti Aminah",
        nameNormalized: "siti aminah",
        checkedInSessionIds: ["s-1"],
      }),
    ];

    const merged = mergeDeltaGuests(
      local,
      [],
      [{ guestId: "g-2", eventSessionId: "s-1" }],
      [
        { guestId: "g-1", eventSessionId: "s-1" },
        { guestId: "g-2", eventSessionId: "s-1" },
      ],
    );

    expect(merged.find((g) => g.id === "g-1")?.checkedInSessionIds).toEqual(["s-2"]);
    expect(merged.find((g) => g.id === "g-2")?.checkedInSessionIds).toEqual(["s-1"]);
  });

  it("menghitung progres per sesi berdasarkan tamu yang diundang ke sesi aktif", () => {
    const guests: CrewCachedGuest[] = [
      makeGuest({
        id: "g-1",
        sessionIds: ["s-akad", "s-resepsi"],
        checkedInSessionIds: ["s-akad"],
      }),
      makeGuest({ id: "g-2", sessionIds: ["s-akad"], checkedInSessionIds: [] }),
      makeGuest({ id: "g-3", sessionIds: ["s-resepsi"], checkedInSessionIds: ["s-resepsi"] }),
      makeGuest({ id: "g-4", sessionIds: ["s-resepsi"], checkedInSessionIds: [] }),
    ];

    expect(sessionProgress(guests, "s-akad")).toEqual({ checkedIn: 1, total: 2, percent: 50 });
    expect(sessionProgress(guests, "s-resepsi")).toEqual({ checkedIn: 1, total: 3, percent: 33 });
    expect(sessionProgress([], "s-akad")).toEqual({ checkedIn: 0, total: 0, percent: 0 });
    expect(isInvitedToSession(guests[1]!, "s-resepsi")).toBe(false);
    expect(isInvitedToSession(guests[1]!, "s-akad")).toBe(true);
    expect(isInvitedToSession(makeGuest({ sessionIds: [] }), "s-resepsi")).toBe(true);
  });

  it("fallback ke total semua tamu jika belum ada penetapan sesi pada tamu", () => {
    const guests: CrewCachedGuest[] = [
      makeGuest({ id: "g-1", sessionIds: [], checkedInSessionIds: ["s-1"] }),
      makeGuest({ id: "g-2", sessionIds: [], checkedInSessionIds: [] }),
    ];
    expect(sessionProgress(guests, "s-1")).toEqual({ checkedIn: 1, total: 2, percent: 50 });
  });
});
