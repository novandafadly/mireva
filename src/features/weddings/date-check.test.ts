import { describe, expect, it } from "vitest";
import { sessionsOutsideWeddingDates, weddingDatesChanged } from "./date-check";

describe("weddingDatesChanged", () => {
  it("mendeteksi perubahan awal atau akhir", () => {
    const base = { dateStart: "2027-06-12", dateEnd: null };
    expect(weddingDatesChanged(base, { ...base })).toBe(false);
    expect(weddingDatesChanged(base, { dateStart: "2027-06-13", dateEnd: null })).toBe(true);
    expect(weddingDatesChanged(base, { dateStart: "2027-06-12", dateEnd: "2027-06-14" })).toBe(
      true,
    );
    expect(weddingDatesChanged({ dateStart: null, dateEnd: null }, base)).toBe(true);
  });
});

describe("sessionsOutsideWeddingDates", () => {
  const dates = { dateStart: "2027-06-12", dateEnd: null };

  it("sesi di hari pernikahan (zona wedding) aman, walau UTC beda hari", () => {
    // 2027-06-11T20:00Z = 2027-06-12 03:00 di Asia/Jakarta
    const result = sessionsOutsideWeddingDates(
      [{ name: "Akad", startsAt: "2027-06-11T20:00:00Z" }],
      dates,
      "Asia/Jakarta",
    );
    expect(result).toEqual([]);
  });

  it("sesi di tanggal lama ditandai", () => {
    const result = sessionsOutsideWeddingDates(
      [
        { name: "Akad", startsAt: "2027-06-12T02:00:00Z" },
        { name: "Resepsi", startsAt: "2027-05-30T05:00:00Z" },
      ],
      dates,
      "Asia/Jakarta",
    );
    expect(result).toEqual(["Resepsi"]);
  });

  it("rentang tanggal memperbolehkan semua hari di dalamnya", () => {
    const result = sessionsOutsideWeddingDates(
      [{ name: "Midodareni", startsAt: "2027-06-13T11:00:00Z" }],
      { dateStart: "2027-06-12", dateEnd: "2027-06-14" },
      "Asia/Jakarta",
    );
    expect(result).toEqual([]);
  });

  it("tanpa tanggal pernikahan atau tanpa jam sesi tidak ada yang ditandai", () => {
    expect(
      sessionsOutsideWeddingDates(
        [{ name: "A", startsAt: "2020-01-01T00:00:00Z" }],
        { dateStart: null, dateEnd: null },
        "Asia/Jakarta",
      ),
    ).toEqual([]);
    expect(
      sessionsOutsideWeddingDates([{ name: "B", startsAt: null }], dates, "Asia/Jakarta"),
    ).toEqual([]);
  });
});
