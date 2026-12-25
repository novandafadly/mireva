import { describe, expect, it } from "vitest";
import {
  defaultPaxFor,
  mergeDeltaGuests,
  mergeQueueStates,
  pickInitialSessionId,
  type CrewCachedGuest,
  type CrewQueueState,
  type QueuedCheckinOp,
} from "./sync";

const S1 = "11111111-1111-4111-8111-111111111111";
const S2 = "22222222-2222-4222-8222-222222222222";

function guest(overrides: Partial<CrewCachedGuest> = {}): CrewCachedGuest {
  return {
    id: "g-1",
    name: "Budi",
    nameNormalized: "budi",
    category: "regular",
    side: "both",
    paxQuota: 4,
    notes: "",
    qrToken: "AbCdEfGhIjKlMnOpQrStUv",
    sessionIds: [S1, S2],
    checkedInSessionIds: [],
    ...overrides,
  };
}

function op(n: number): QueuedCheckinOp {
  return {
    clientOpId: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    eventSessionId: S1,
    method: "qr",
    qrToken: "AbCdEfGhIjKlMnOpQrStUv",
    paxActual: 1,
    checkedInAt: "2026-12-25T10:00:00.000Z",
  };
}

describe("pilihan sesi acara", () => {
  const sessions = [
    { id: S1, name: "Akad", kind: "akad" },
    { id: S2, name: "Resepsi", kind: "resepsi" },
  ];

  it("memakai pilihan tersimpan bila masih ada di daftar sesi", () => {
    expect(pickInitialSessionId(sessions, S2)).toBe(S2);
  });

  it("wajib memilih bila sesi lebih dari satu dan belum ada pilihan sah", () => {
    expect(pickInitialSessionId(sessions, null)).toBe("");
    expect(pickInitialSessionId(sessions, "sesi-yang-sudah-dihapus")).toBe("");
  });

  it("otomatis memilih bila hanya ada satu sesi", () => {
    expect(pickInitialSessionId([sessions[0]!], null)).toBe(S1);
    expect(pickInitialSessionId([], null)).toBe("");
  });
});

describe("jumlah orang awal", () => {
  it("memakai RSVP hadir untuk sesi itu, lalu kuota", () => {
    expect(defaultPaxFor(guest({ rsvpPax: { [S1]: 2 } }), S1)).toBe(2);
    expect(defaultPaxFor(guest({ rsvpPax: { [S1]: 2 } }), S2)).toBe(4);
    expect(defaultPaxFor(guest(), S1)).toBe(4);
  });

  it("tanpa tamu dikenal (kode belum ada di cache) jatuh ke 1, dan dibatasi 1 sampai 50", () => {
    expect(defaultPaxFor(undefined, S1)).toBe(1);
    expect(defaultPaxFor(guest({ paxQuota: 0 }), S1)).toBe(1);
    expect(defaultPaxFor(guest({ paxQuota: 99 }), S1)).toBe(50);
  });

  it("delta menggabungkan RSVP per tamu tanpa menghapus yang lama", () => {
    const merged = mergeDeltaGuests(
      [guest({ rsvpPax: { [S1]: 2 } })],
      [],
      [],
      [],
      [{ guestId: "g-1", eventSessionId: S2, pax: 3 }],
    );
    expect(merged[0]?.rsvpPax).toEqual({ [S1]: 2, [S2]: 3 });
  });
});

describe("antrean dari tautan lama untuk wedding yang sama", () => {
  it("menggabungkan antrean lama ke antrean baru tanpa menggandakan op", () => {
    const fresh: CrewQueueState = { items: [op(2)], rejected: [] };
    const old: CrewQueueState = {
      items: [op(1), op(2)],
      rejected: [{ op: op(9), reason: "guest_not_found", rejectedAt: "t" }],
    };
    const merged = mergeQueueStates(fresh, old);
    expect(merged.items.map((i) => i.clientOpId)).toEqual([op(2).clientOpId, op(1).clientOpId]);
    expect(merged.rejected).toHaveLength(1);
  });
});
