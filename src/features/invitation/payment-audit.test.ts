import { describe, expect, it } from "vitest";
import { diffPaymentInfo } from "./payment-audit";

const account = (n: string) => ({ bankName: "BCA", accountNumber: n, accountHolder: "Rina" });
const envelope = (accounts: ReturnType<typeof account>[], qris = "") => [
  { type: "hero", data: {} },
  { type: "envelope", data: { bankAccounts: accounts, qrisImageUrl: qris } },
];

describe("diffPaymentInfo", () => {
  it("tidak ada perubahan mengembalikan null", () => {
    expect(diffPaymentInfo(envelope([account("1")]), envelope([account("1")]))).toBeNull();
  });

  it("menghitung rekening yang ditambah dan dihapus", () => {
    expect(
      diffPaymentInfo(envelope([account("1")]), envelope([account("1"), account("2")])),
    ).toEqual({
      accountsAdded: 1,
      accountsRemoved: 0,
      qris: "unchanged",
    });
    expect(diffPaymentInfo(envelope([account("1")]), envelope([account("2")]))).toEqual({
      accountsAdded: 1,
      accountsRemoved: 1,
      qris: "unchanged",
    });
  });

  it("mengenali QRIS ditambah, diganti, dan dihapus", () => {
    expect(diffPaymentInfo(envelope([]), envelope([], "https://x.id/a.png"))?.qris).toBe("added");
    expect(
      diffPaymentInfo(envelope([], "https://x.id/a.png"), envelope([], "https://x.id/b.png"))?.qris,
    ).toBe("changed");
    expect(diffPaymentInfo(envelope([], "https://x.id/a.png"), envelope([]))?.qris).toBe("removed");
  });

  it("hasil tidak pernah memuat nomor rekening atau alamat gambar", () => {
    const result = diffPaymentInfo(
      envelope([account("123456789")]),
      envelope([], "https://x.id/q.png"),
    );
    const text = JSON.stringify(result);
    expect(text).not.toContain("123456789");
    expect(text).not.toContain("x.id");
  });

  it("tanpa bagian amplop sama sekali dianggap kosong", () => {
    expect(diffPaymentInfo(null, [{ type: "hero" }])).toBeNull();
  });
});
