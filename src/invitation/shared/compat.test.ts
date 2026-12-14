import { describe, expect, it, vi } from "vitest";
import { closeModalSafely, copyText, openModalSafely, resolveAudioContext } from "./compat";

describe("copyText", () => {
  it("memakai navigator.clipboard bila tersedia", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    await expect(copyText("123", { clipboard: { writeText } })).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith("123");
  });

  it("jatuh ke execCommand bila clipboard tidak ada (webview)", async () => {
    const legacy = vi.fn().mockReturnValue(true);
    await expect(copyText("123", { clipboard: undefined, legacyCopy: legacy })).resolves.toBe(true);
    expect(legacy).toHaveBeenCalledWith("123");
  });

  it("jatuh ke execCommand bila clipboard menolak", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    const legacy = vi.fn().mockReturnValue(true);
    await expect(copyText("123", { clipboard: { writeText }, legacyCopy: legacy })).resolves.toBe(
      true,
    );
  });

  it("false bila kedua cara gagal", async () => {
    const legacy = vi.fn().mockReturnValue(false);
    await expect(copyText("123", { clipboard: undefined, legacyCopy: legacy })).resolves.toBe(
      false,
    );
  });
});

describe("resolveAudioContext", () => {
  it("memilih AudioContext standar", () => {
    const standard = class {};
    expect(resolveAudioContext({ AudioContext: standard })).toBe(standard);
  });

  it("memakai webkitAudioContext pada Safari lama", () => {
    const webkit = class {};
    expect(resolveAudioContext({ webkitAudioContext: webkit })).toBe(webkit);
  });

  it("null bila tidak ada", () => {
    expect(resolveAudioContext({})).toBeNull();
  });
});

describe("openModalSafely", () => {
  it("memakai showModal bila ada", () => {
    const showModal = vi.fn();
    const setAttribute = vi.fn();
    openModalSafely({ showModal, setAttribute });
    expect(showModal).toHaveBeenCalled();
    expect(setAttribute).not.toHaveBeenCalled();
  });

  it("memakai atribut open bila showModal tidak ada", () => {
    const setAttribute = vi.fn();
    openModalSafely({ setAttribute });
    expect(setAttribute).toHaveBeenCalledWith("open", "");
  });
});

describe("closeModalSafely", () => {
  it("memakai close bila ada, kalau tidak melepas atribut open", () => {
    const close = vi.fn();
    const removeAttribute = vi.fn();
    closeModalSafely({ close, removeAttribute });
    expect(close).toHaveBeenCalled();
    closeModalSafely({ removeAttribute });
    expect(removeAttribute).toHaveBeenCalledWith("open");
  });
});
