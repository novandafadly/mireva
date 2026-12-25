import { describe, expect, it } from "vitest";
import {
  countWeddingSessions,
  initialSessionSelection,
  needsSessionChoice,
} from "./session-choice";

describe("initialSessionSelection", () => {
  it("mulai kosong bila sesinya lebih dari satu", () => {
    expect(initialSessionSelection(["a", "b"]).size).toBe(0);
  });
  it("memilih satu-satunya sesi", () => {
    expect([...initialSessionSelection(["a"])]).toEqual(["a"]);
  });
  it("kosong tanpa sesi", () => {
    expect(initialSessionSelection([]).size).toBe(0);
  });
});

describe("needsSessionChoice", () => {
  it("wajib memilih bila sesi lebih dari satu dan belum ada yang dipilih", () => {
    expect(needsSessionChoice(3, 0)).toBe(true);
  });
  it("tidak wajib bila sudah memilih, atau sesinya satu atau nol", () => {
    expect(needsSessionChoice(3, 1)).toBe(false);
    expect(needsSessionChoice(1, 0)).toBe(false);
    expect(needsSessionChoice(0, 0)).toBe(false);
  });
});

describe("countWeddingSessions", () => {
  const table = (result: { data: unknown[] | null; error: { message: string } | null }) =>
    (() => ({ select: () => ({ eq: async () => result }) })) as never;

  it("menghitung baris sesi", async () => {
    expect(await countWeddingSessions(table({ data: [{}, {}], error: null }), "w")).toBe(2);
  });
  it("null bila gagal membaca", async () => {
    expect(await countWeddingSessions(table({ data: null, error: { message: "x" } }), "w")).toBe(
      null,
    );
  });
});
