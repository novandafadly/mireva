import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  buildMidtransEventKey,
  mapMidtransStatus,
  parseGrossAmount,
  verifyMidtransSignature,
} from "./midtrans";

const SERVER_KEY = "SB-Mid-server-test-key";

function sign(orderId: string, statusCode: string, gross: string, key = SERVER_KEY) {
  return createHash("sha512").update(`${orderId}${statusCode}${gross}${key}`).digest("hex");
}

describe("verifyMidtransSignature", () => {
  const base = { order_id: "MIR-abc12345", status_code: "200", gross_amount: "149000.00" };

  it("menerima tanda tangan SHA-512 yang benar", () => {
    const signature_key = sign(base.order_id, base.status_code, base.gross_amount);
    expect(verifyMidtransSignature({ ...base, signature_key }, SERVER_KEY)).toBe(true);
  });

  it("menolak tanda tangan palsu, kosong, atau dari kunci lain", () => {
    expect(verifyMidtransSignature({ ...base, signature_key: "0".repeat(128) }, SERVER_KEY)).toBe(
      false,
    );
    expect(verifyMidtransSignature({ ...base, signature_key: "" }, SERVER_KEY)).toBe(false);
    const other = sign(base.order_id, base.status_code, base.gross_amount, "kunci-lain");
    expect(verifyMidtransSignature({ ...base, signature_key: other }, SERVER_KEY)).toBe(false);
  });

  it("menolak bila nominal diubah setelah ditandatangani", () => {
    const signature_key = sign(base.order_id, base.status_code, base.gross_amount);
    expect(
      verifyMidtransSignature({ ...base, gross_amount: "1000.00", signature_key }, SERVER_KEY),
    ).toBe(false);
  });

  it("menolak payload tanpa field wajib atau server key kosong", () => {
    expect(verifyMidtransSignature({ order_id: "x" }, SERVER_KEY)).toBe(false);
    expect(verifyMidtransSignature({ ...base, signature_key: "a" }, "")).toBe(false);
  });
});

describe("parseGrossAmount", () => {
  it("mengubah string rupiah bulat menjadi integer", () => {
    expect(parseGrossAmount("149000.00")).toBe(149000);
    expect(parseGrossAmount("149000")).toBe(149000);
  });

  it("menolak pecahan, negatif, dan bukan angka", () => {
    expect(parseGrossAmount("149000.50")).toBeNull();
    expect(parseGrossAmount("-1")).toBeNull();
    expect(parseGrossAmount("abc")).toBeNull();
    expect(parseGrossAmount("")).toBeNull();
    expect(parseGrossAmount("1e9")).toBeNull();
  });
});

describe("mapMidtransStatus", () => {
  it("memetakan status notifikasi ke status order", () => {
    expect(mapMidtransStatus({ transaction_status: "settlement" })).toBe("paid");
    expect(mapMidtransStatus({ transaction_status: "capture", fraud_status: "accept" })).toBe(
      "paid",
    );
    expect(mapMidtransStatus({ transaction_status: "capture", fraud_status: "challenge" })).toBe(
      "pending",
    );
    expect(mapMidtransStatus({ transaction_status: "pending" })).toBe("pending");
    expect(mapMidtransStatus({ transaction_status: "expire" })).toBe("expired");
    expect(mapMidtransStatus({ transaction_status: "cancel" })).toBe("cancelled");
    expect(mapMidtransStatus({ transaction_status: "deny" })).toBe("failed");
    expect(mapMidtransStatus({ transaction_status: "failure" })).toBe("failed");
    expect(mapMidtransStatus({ transaction_status: "refund" })).toBe("refunded");
  });

  it("mengembalikan null untuk status tak dikenal atau refund parsial", () => {
    expect(mapMidtransStatus({ transaction_status: "partial_refund" })).toBeNull();
    expect(mapMidtransStatus({ transaction_status: "authorize" })).toBeNull();
    expect(mapMidtransStatus({})).toBeNull();
  });
});

describe("buildMidtransEventKey", () => {
  it("stabil untuk notifikasi yang sama dan berbeda untuk transisi berbeda", () => {
    const a = {
      order_id: "MIR-1",
      transaction_status: "settlement",
      status_code: "200",
      transaction_id: "t1",
    };
    expect(buildMidtransEventKey(a)).toBe(buildMidtransEventKey({ ...a }));
    expect(buildMidtransEventKey(a)).not.toBe(
      buildMidtransEventKey({ ...a, transaction_status: "pending" }),
    );
  });
});
