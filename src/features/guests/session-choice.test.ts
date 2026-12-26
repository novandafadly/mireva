import { describe, expect, it } from "vitest";
import {
  countWeddingSessions,
  initialSessionSelection,
  needsSessionChoice,
  planSessionChanges,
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

describe("planSessionChanges", () => {
  it("hanya melepas sesi yang tampil di formulir dan tidak lagi dicentang", () => {
    expect(planSessionChanges(["a", "b"], ["a"])).toEqual({ remove: ["b"], add: ["a"] });
  });

  it("sesi yang tidak termuat di formulir tidak pernah dilepas", () => {
    const plan = planSessionChanges(["a"], ["a"]);
    expect(plan.remove).toEqual([]);
  });

  it("tanpa daftar termuat (klien lama) tidak ada yang dilepas", () => {
    expect(planSessionChanges([], ["a"])).toEqual({ remove: [], add: ["a"] });
  });
});
