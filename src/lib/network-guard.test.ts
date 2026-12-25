import { describe, expect, it } from "vitest";
import { guardNetwork, isNetworkError } from "./network-guard";

type State = { saved?: boolean; error?: string };

describe("isNetworkError", () => {
  it("mengenali galat fetch dari berbagai peramban", () => {
    expect(isNetworkError(new TypeError("Failed to fetch"))).toBe(true);
    expect(isNetworkError(new TypeError("Load failed"))).toBe(true);
    expect(isNetworkError(new TypeError("NetworkError when attempting to fetch resource."))).toBe(
      true,
    );
  });
  it("tidak menganggap galat lain sebagai jaringan", () => {
    expect(isNetworkError(new Error("Failed to fetch"))).toBe(false);
    expect(isNetworkError(new TypeError("x is not a function"))).toBe(false);
    expect(isNetworkError("Failed to fetch")).toBe(false);
  });
});

describe("guardNetwork", () => {
  it("meneruskan hasil action bila berhasil", async () => {
    const guarded = guardNetwork<State, [FormData]>(async () => ({ saved: true }));
    expect(await guarded({}, new FormData())).toEqual({ saved: true });
  });

  it("galat jaringan menjadi networkLost dan state sebelumnya dipertahankan", async () => {
    const guarded = guardNetwork<State, [FormData]>(async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(await guarded({ error: "slugTaken" }, new FormData())).toEqual({
      error: "slugTaken",
      networkLost: true,
    });
  });

  it("tanda networkLost lama tidak ikut ke action berikutnya", async () => {
    let seen: State | undefined;
    const guarded = guardNetwork<State, [FormData]>(async (state) => {
      seen = state;
      return { saved: true };
    });
    expect(await guarded({ networkLost: true }, new FormData())).toEqual({ saved: true });
    expect(seen).toEqual({});
  });

  it("redirect dan notFound dari Next dilempar ulang", async () => {
    const redirectError = Object.assign(new Error("NEXT_REDIRECT"), {
      digest: "NEXT_REDIRECT;replace;/app;307;",
    });
    const guarded = guardNetwork<State, [FormData]>(async () => {
      throw redirectError;
    });
    await expect(guarded({}, new FormData())).rejects.toBe(redirectError);
  });

  it("galat server biasa dilempar ulang", async () => {
    const guarded = guardNetwork<State, [FormData]>(async () => {
      throw new Error("boom");
    });
    await expect(guarded({}, new FormData())).rejects.toThrow("boom");
  });
});
