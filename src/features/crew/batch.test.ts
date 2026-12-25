import { describe, expect, it } from "vitest";
import { parseCheckinBatch, permanentRpcError } from "./batch";
import { flushOfflineQueue, type QueuedCheckinOp } from "./sync";

const SESSION = "11111111-1111-4111-8111-111111111111";
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const good = (n: number) => ({
  clientOpId: id(n),
  eventSessionId: SESSION,
  method: "qr",
  qrToken: "AbCdEfGhIjKlMnOpQrStUv",
  paxActual: 1,
});

describe("batch check-in: validasi per item", () => {
  it("satu kode asing tidak menggagalkan item lain dalam batch yang sama", () => {
    const parsed = parseCheckinBatch({
      items: [
        good(1),
        { ...good(2), qrToken: "00020101021226610014ID.CO.QRIS.WWW0215ID12345" },
        good(3),
      ],
    });
    expect(parsed?.valid.map((v) => v.clientOpId)).toEqual([id(1), id(3)]);
    expect(parsed?.invalid).toEqual([{ clientOpId: id(2) }]);
  });

  it("menolak batch yang bentuknya tidak sah (bukan array, kosong, terlalu besar)", () => {
    expect(parseCheckinBatch(null)).toBeNull();
    expect(parseCheckinBatch({ items: [] })).toBeNull();
    expect(parseCheckinBatch({ items: "x" })).toBeNull();
    expect(
      parseCheckinBatch({ items: Array.from({ length: 201 }, (_, i) => good(i + 1)) }),
    ).toBeNull();
  });

  it("item tanpa clientOpId sah tidak bisa dilaporkan dan dilewati tanpa melempar", () => {
    const parsed = parseCheckinBatch({ items: [{ foo: 1 }, good(1)] });
    expect(parsed?.valid).toHaveLength(1);
    expect(parsed?.invalid).toHaveLength(0);
  });

  it("clientOpId ganda dalam satu batch hanya diproses sekali", () => {
    const parsed = parseCheckinBatch({ items: [good(1), good(1)] });
    expect(parsed?.valid).toHaveLength(1);
  });

  it("membedakan galat RPC permanen dari sementara", () => {
    expect(permanentRpcError("guest_not_found")).toBe("guest_not_found");
    expect(permanentRpcError("invalid_session")).toBe("invalid_session");
    expect(permanentRpcError("connection reset")).toBeNull();
    expect(permanentRpcError(undefined)).toBeNull();
  });
});

describe("flushOfflineQueue: kegagalan batch kedua tidak membuang hasil batch pertama", () => {
  it("mengembalikan hasil yang sudah ada dan galatnya", async () => {
    const queue: QueuedCheckinOp[] = [1, 2, 3].map((n) => ({
      ...good(n),
      method: "qr" as const,
      checkedInAt: "2026-12-25T10:00:00.000Z",
    }));
    let call = 0;
    const out = await flushOfflineQueue(
      queue,
      async (batch) => {
        call += 1;
        if (call === 2) throw new Error("sync_failed");
        return batch.map((o) => ({ clientOpId: o.clientOpId, status: "checked_in" as const }));
      },
      2,
    );
    expect(out.results).toHaveLength(2);
    expect(out.remaining.map((o) => o.clientOpId)).toEqual([id(3)]);
    expect(out.error).toBeInstanceOf(Error);
  });
});
