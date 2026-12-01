import { describe, expect, it } from "vitest";
import {
  filterLocalGuests,
  flushOfflineQueue,
  mergeDeltaGuests,
  type CrewCachedGuest,
  type QueuedCheckinOp,
} from "./sync";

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
    const local: CrewCachedGuest[] = [
      {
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
      },
    ];

    const merged = mergeDeltaGuests(local, [], [{ guestId: "g-1", eventSessionId: "s-1" }]);
    expect(merged[0]?.checkedInSessionIds).toEqual(["s-1"]);
    expect(filterLocalGuests(merged, "santoso")).toHaveLength(1);
    expect(filterLocalGuests(merged, "tidak-ada")).toHaveLength(0);
  });
});
