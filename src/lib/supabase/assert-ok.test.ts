import { afterEach, describe, expect, it, vi } from "vitest";
import { assertOk } from "./assert-ok";

describe("assertOk", () => {
  afterEach(() => vi.restoreAllMocks());

  it("mengembalikan hasil bila tidak ada galat, termasuk data kosong yang sah", () => {
    const result = { data: [], error: null };
    expect(assertOk(result, "tamu")).toBe(result);
  });

  it("melempar galat bernama bila pembacaan gagal, tanpa membocorkan pesan basis data", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() =>
      assertOk({ data: null, error: { message: "relation x missing" } }, "tamu"),
    ).toThrow("Gagal memuat tamu");
    expect(log).toHaveBeenCalledWith(expect.stringContaining("relation x missing"));
  });
});
