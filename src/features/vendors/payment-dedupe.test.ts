import { describe, expect, it } from "vitest";
import { dropExistingPayments } from "./payment-dedupe";

const dp = { kind: "dp", amount: 5_000_000, due_date: "2027-01-10" };
const pelunasan = { kind: "pelunasan", amount: 10_000_000, due_date: "2027-03-01" };

describe("dropExistingPayments", () => {
  it("membuang jadwal yang sudah ada sehingga pilih dua kali tidak menggandakan", () => {
    expect(dropExistingPayments([dp, pelunasan], [dp, pelunasan])).toEqual([]);
  });

  it("menyimpan hanya jadwal yang baru", () => {
    expect(dropExistingPayments([dp, pelunasan], [dp])).toEqual([pelunasan]);
  });

  it("nominal atau tanggal berbeda dianggap jadwal lain", () => {
    expect(dropExistingPayments([{ ...dp, amount: 6_000_000 }], [dp])).toHaveLength(1);
    expect(dropExistingPayments([{ ...dp, due_date: null }], [dp])).toHaveLength(1);
  });

  it("dua baris kembar dalam satu kiriman hanya disimpan sekali", () => {
    expect(dropExistingPayments([dp, dp], [])).toEqual([dp]);
  });
});
