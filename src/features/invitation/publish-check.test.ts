import { describe, expect, it } from "vitest";
import { publishWarnings } from "./publish-check";

// 08.00 WIB = 01:00Z, 11.00 WIB = 04:00Z, 09.30 WIB = 02:30Z
const base = { dateStart: "2027-06-12", timezone: "Asia/Jakarta" as const };
const venue = { venueName: "Gedung Serbaguna", venueAddress: "" };

describe("publishWarnings", () => {
  it("kosong bila tanggal, tempat, dan jam sudah dilengkapi", () => {
    expect(
      publishWarnings({
        ...base,
        sessions: [{ startsAt: "2027-06-12T02:30:00Z", ...venue }],
      }),
    ).toEqual([]);
  });

  it("memberi peringatan tanggal belum ada", () => {
    expect(
      publishWarnings({
        ...base,
        dateStart: null,
        sessions: [{ startsAt: null, ...venue }],
      }),
    ).toEqual(["noDate"]);
  });

  it("memberi peringatan tempat kosong (nama dan alamat sama-sama kosong)", () => {
    expect(
      publishWarnings({
        ...base,
        sessions: [{ startsAt: "2027-06-12T02:30:00Z", venueName: " ", venueAddress: "" }],
      }),
    ).toEqual(["noVenue"]);
    expect(
      publishWarnings({
        ...base,
        sessions: [
          { startsAt: "2027-06-12T02:30:00Z", venueName: "", venueAddress: "Jl. Mawar 1" },
        ],
      }),
    ).toEqual([]);
  });

  it("memberi peringatan jam masih bawaan (08.00 atau 11.00 di zona wedding)", () => {
    expect(
      publishWarnings({ ...base, sessions: [{ startsAt: "2027-06-12T01:00:00Z", ...venue }] }),
    ).toEqual(["defaultTime"]);
    expect(
      publishWarnings({ ...base, sessions: [{ startsAt: "2027-06-12T04:00:00Z", ...venue }] }),
    ).toEqual(["defaultTime"]);
  });

  it("membaca jam di zona wedding, bukan UTC", () => {
    // 01:00Z adalah 10.00 WIT, bukan jam bawaan.
    expect(
      publishWarnings({
        dateStart: "2027-06-12",
        timezone: "Asia/Jayapura",
        sessions: [{ startsAt: "2027-06-12T01:00:00Z", ...venue }],
      }),
    ).toEqual([]);
  });

  it("tanpa sesi: memberi tahu, tanpa peringatan tempat atau jam", () => {
    expect(publishWarnings({ ...base, sessions: [] })).toEqual(["noSessions"]);
  });
});
