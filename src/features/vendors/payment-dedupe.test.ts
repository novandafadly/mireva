import { describe, expect, it } from "vitest";
import { dropExistingPayments, planVendorSchedule, type ExistingPayment } from "./payment-dedupe";

const row = (kind: string, amount: number, due: string | null = null) => ({
  kind,
  amount,
  due_date: due,
});
const existing = (
  id: string,
  kind: string,
  amount: number,
  status: string,
  due: string | null = null,
): ExistingPayment => ({ id, kind, amount, due_date: due, status });

describe("dropExistingPayments", () => {
  it("melewati baris yang sudah ada dan baris kembar di input", () => {
    expect(
      dropExistingPayments([row("dp", 100), row("dp", 100), row("termin", 50)], [row("dp", 100)]),
    ).toEqual([row("termin", 50)]);
  });
});

describe("planVendorSchedule", () => {
  it("pilih ulang paket yang sama: tidak menambah dan tidak membatalkan apa pun", () => {
    const plan = planVendorSchedule(
      [row("dp", 100, "2027-01-01"), row("pelunasan", 400, "2027-03-01")],
      [
        existing("a", "dp", 100, "scheduled", "2027-01-01"),
        existing("b", "pelunasan", 400, "scheduled", "2027-03-01"),
      ],
    );
    expect(plan).toEqual({ toInsert: [], toCancel: [], cancelTotal: 0 });
  });

  it("ganti paket: jadwal lama yang belum dibayar dibatalkan, DP yang sudah lunas tidak disentuh", () => {
    const plan = planVendorSchedule(
      [row("dp", 200, "2027-01-01"), row("pelunasan", 800, "2027-03-01")],
      [
        existing("paid-dp", "dp", 100, "paid", "2027-01-01"),
        existing("old-lunas", "pelunasan", 400, "scheduled", "2027-03-01"),
        existing("old-termin", "termin", 50, "scheduled"),
      ],
    );
    expect(plan.toCancel.map((p) => p.id)).toEqual(["old-lunas", "old-termin"]);
    expect(plan.cancelTotal).toBe(450);
    expect(plan.toInsert).toEqual([
      row("dp", 200, "2027-01-01"),
      row("pelunasan", 800, "2027-03-01"),
    ]);
  });

  it("tanpa jadwal baru, jadwal lama tidak diubah", () => {
    const plan = planVendorSchedule([], [existing("a", "dp", 100, "scheduled")]);
    expect(plan).toEqual({ toInsert: [], toCancel: [], cancelTotal: 0 });
  });

  it("baris lunas tidak pernah masuk daftar batal walau tidak ada di paket baru", () => {
    const plan = planVendorSchedule([row("dp", 1)], [existing("p", "pelunasan", 9, "paid")]);
    expect(plan.toCancel).toEqual([]);
  });
});
