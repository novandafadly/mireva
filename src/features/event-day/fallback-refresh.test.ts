import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FALLBACK_REFRESH_MS, startFallbackRefresh } from "./fallback-refresh";

describe("startFallbackRefresh", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("memuat ulang tiap selang sampai dihentikan", () => {
    const refresh = vi.fn();
    const stop = startFallbackRefresh(refresh);
    vi.advanceTimersByTime(FALLBACK_REFRESH_MS * 3);
    expect(refresh).toHaveBeenCalledTimes(3);
    stop();
    vi.advanceTimersByTime(FALLBACK_REFRESH_MS * 3);
    expect(refresh).toHaveBeenCalledTimes(3);
  });

  it("selang berada di antara 15 dan 30 detik", () => {
    expect(FALLBACK_REFRESH_MS).toBeGreaterThanOrEqual(15_000);
    expect(FALLBACK_REFRESH_MS).toBeLessThanOrEqual(30_000);
  });
});
