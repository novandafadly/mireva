import { describe, expect, it } from "vitest";
import {
  applySyncResults,
  classifyScan,
  dismissRejected,
  enqueueOp,
  isPlausibleQrToken,
  markGuestCheckedIn,
  rejectInvalidOps,
  type CrewCachedGuest,
  type CrewQueueState,
  type QueuedCheckinOp,
} from "./sync";

const SESSION = "11111111-1111-4111-8111-111111111111";
const TOKEN = "AbCdEfGhIjKlMnOpQrStUv"; // 22 karakter base64url, bentuk token QR tamu

function op(n: number, overrides: Partial<QueuedCheckinOp> = {}): QueuedCheckinOp {
  return {
    clientOpId: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    eventSessionId: SESSION,
    method: "qr",
    qrToken: TOKEN,
    paxActual: 1,
    checkedInAt: "2026-12-25T10:00:00.000Z",
    ...overrides,
  };
}

function guest(overrides: Partial<CrewCachedGuest> = {}): CrewCachedGuest {
  return {
    id: "g-1",
    name: "Budi",
    nameNormalized: "budi",
    category: "regular",
    side: "both",
    paxQuota: 2,
    notes: "",
    qrToken: TOKEN,
    sessionIds: [SESSION],
    checkedInSessionIds: [],
    ...overrides,
  };
}

const empty: CrewQueueState = { items: [], rejected: [] };

describe("antrean crew: sinkronisasi tidak menghilangkan check-in baru", () => {
  it("hanya menghapus op yang dikonfirmasi server dari antrean TERBARU", () => {
    const sent = [op(1), op(2)];
    // op 3 masuk saat request masih berjalan
    const latest: CrewQueueState = { items: [...sent, op(3)], rejected: [] };

    const next = applySyncResults(
      latest,
      [
        { clientOpId: sent[0]!.clientOpId, status: "checked_in" },
        { clientOpId: sent[1]!.clientOpId, status: "idempotent" },
      ],
      "2026-12-25T10:01:00.000Z",
    );

    expect(next.items.map((i) => i.clientOpId)).toEqual([op(3).clientOpId]);
  });

  it("op dengan hasil error sementara tetap di antrean untuk dicoba lagi", () => {
    const next = applySyncResults(
      { items: [op(1)], rejected: [] },
      [{ clientOpId: op(1).clientOpId, status: "error" }],
      "2026-12-25T10:01:00.000Z",
    );
    expect(next.items).toHaveLength(1);
    expect(next.rejected).toHaveLength(0);
  });

  it("dua enqueue berturut-turut tidak saling menimpa dan tidak menggandakan op yang sama", () => {
    let state = enqueueOp(empty, op(1));
    state = enqueueOp(state, op(2));
    state = enqueueOp(state, op(2));
    expect(state.items.map((i) => i.clientOpId)).toEqual([op(1).clientOpId, op(2).clientOpId]);
  });

  it("menandai tamu check-in secara lokal tanpa menimpa tanda lain", () => {
    const before = [guest(), guest({ id: "g-2", checkedInSessionIds: ["s-lain"] })];
    const after = markGuestCheckedIn(before, "g-2", SESSION);
    expect(after.find((g) => g.id === "g-2")?.checkedInSessionIds).toEqual(["s-lain", SESSION]);
    expect(after.find((g) => g.id === "g-1")?.checkedInSessionIds).toEqual([]);
    expect(markGuestCheckedIn(after, "g-2", SESSION)).toEqual(after);
  });
});

describe("antrean crew: satu item buruk tidak memblokir yang lain", () => {
  it("item yang ditolak permanen keluar dari antrean tetapi tetap terlihat di daftar ditolak", () => {
    const next = applySyncResults(
      { items: [op(1), op(2)], rejected: [] },
      [
        { clientOpId: op(1).clientOpId, status: "rejected", reason: "guest_not_found" },
        { clientOpId: op(2).clientOpId, status: "checked_in" },
      ],
      "2026-12-25T10:01:00.000Z",
    );
    expect(next.items).toHaveLength(0);
    expect(next.rejected).toEqual([
      {
        op: op(1),
        reason: "guest_not_found",
        rejectedAt: "2026-12-25T10:01:00.000Z",
      },
    ]);
  });

  it("antrean macet lama (kode asing seperti QRIS) dipindah ke daftar ditolak sebelum dikirim", () => {
    const qris = op(1, {
      qrToken: "00020101021226610014ID.CO.QRIS.WWW0215ID1234567890123",
    });
    const tooShort = op(2, { qrToken: "abc" });
    const good = op(3);
    const next = rejectInvalidOps(
      { items: [qris, tooShort, good], rejected: [] },
      "2026-12-25T10:01:00.000Z",
    );
    expect(next.items.map((i) => i.clientOpId)).toEqual([good.clientOpId]);
    expect(next.rejected.map((r) => r.op.clientOpId)).toEqual([
      qris.clientOpId,
      tooShort.clientOpId,
    ]);
    expect(next.rejected.every((r) => r.reason === "invalid_qr")).toBe(true);
  });

  it("op dengan guestId tidak diperiksa bentuk token, dan walk-in butuh nama", () => {
    const manual = op(1, {
      method: "manual",
      guestId: "22222222-2222-4222-8222-222222222222",
      qrToken: undefined,
    });
    const walkInNoName = op(2, { method: "walk_in", qrToken: undefined, walkInName: "  " });
    const next = rejectInvalidOps(
      { items: [manual, walkInNoName], rejected: [] },
      "2026-12-25T10:01:00.000Z",
    );
    expect(next.items).toEqual([manual]);
    expect(next.rejected[0]?.reason).toBe("invalid_op");
  });

  it("menutup satu atau semua entri ditolak", () => {
    const state: CrewQueueState = {
      items: [],
      rejected: [
        { op: op(1), reason: "guest_not_found", rejectedAt: "t" },
        { op: op(2), reason: "invalid_qr", rejectedAt: "t" },
      ],
    };
    expect(dismissRejected(state, op(1).clientOpId).rejected).toHaveLength(1);
    expect(dismissRejected(state).rejected).toHaveLength(0);
  });
});

describe("pemindaian: kode asing ditolak saat scan", () => {
  it("mengenali tamu di cache", () => {
    expect(classifyScan(TOKEN, [guest()])).toEqual({ kind: "known", guest: guest() });
  });

  it("kode dengan bentuk token valid tapi belum ada di cache tetap boleh diantre (server yang menilai)", () => {
    expect(classifyScan("ZyXwVuTsRqPoNmLkJiHgFe", [guest()])).toEqual({
      kind: "unverified",
      code: "ZyXwVuTsRqPoNmLkJiHgFe",
    });
  });

  it("menolak QR asing (QRIS, URL, teks pendek)", () => {
    for (const code of [
      "00020101021226610014ID.CO.QRIS.WWW0215ID1234567890123",
      "https://contoh.id/x",
      "abc",
      "",
    ]) {
      expect(classifyScan(code, [guest()])).toEqual({ kind: "invalid" });
    }
    expect(isPlausibleQrToken(TOKEN)).toBe(true);
    expect(isPlausibleQrToken(`${TOKEN}${"x".repeat(43)}`)).toBe(false);
  });
});
