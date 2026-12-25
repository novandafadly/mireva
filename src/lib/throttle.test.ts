import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createThrottledRefresh } from "./throttle";

describe("createThrottledRefresh", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("panggilan pertama langsung jalan", () => {
    const fn = vi.fn();
    const t = createThrottledRefresh(fn, 3000);
    t.trigger();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("banyak event dalam jendela digabung jadi satu, dan event terakhir tetap memicu refresh", () => {
    const fn = vi.fn();
    const t = createThrottledRefresh(fn, 3000);
    t.trigger();
    vi.advanceTimersByTime(500);
    t.trigger();
    vi.advanceTimersByTime(500);
    t.trigger();
    expect(fn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(2000);
    expect(fn).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(10_000);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("paling sering sekali per jendela", () => {
    const fn = vi.fn();
    const t = createThrottledRefresh(fn, 3000);
    for (let i = 0; i < 100; i++) {
      t.trigger();
      vi.advanceTimersByTime(100);
    }
    vi.advanceTimersByTime(3000);
    // 10 detik simulasi: paling banyak 1 + ceil(10/3) panggilan
    expect(fn.mock.calls.length).toBeLessThanOrEqual(5);
    expect(fn.mock.calls.length).toBeGreaterThanOrEqual(3);
  });

  it("cancel membatalkan refresh tertunda", () => {
    const fn = vi.fn();
    const t = createThrottledRefresh(fn, 3000);
    t.trigger();
    t.trigger();
    t.cancel();
    vi.advanceTimersByTime(10_000);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
