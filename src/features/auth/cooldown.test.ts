import { describe, expect, it } from "vitest";
import { cooldownRemaining, RESEND_COOLDOWN_SECONDS } from "./cooldown";

describe("cooldownRemaining", () => {
  it("penuh tepat setelah kirim", () => {
    expect(cooldownRemaining(1_000, 1_000)).toBe(RESEND_COOLDOWN_SECONDS);
  });

  it("berkurang tiap detik dan membulat ke atas", () => {
    expect(cooldownRemaining(0, 30_000)).toBe(30);
    expect(cooldownRemaining(0, 30_500)).toBe(30);
    expect(cooldownRemaining(0, 59_001)).toBe(1);
  });

  it("nol setelah jeda habis dan tidak pernah negatif", () => {
    expect(cooldownRemaining(0, 60_000)).toBe(0);
    expect(cooldownRemaining(0, 600_000)).toBe(0);
  });

  it("jam mundur tidak melebihi jeda penuh", () => {
    expect(cooldownRemaining(10_000, 0)).toBe(RESEND_COOLDOWN_SECONDS);
  });
});
