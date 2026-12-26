import { describe, expect, it } from "vitest";
import { CAMERA_CONSTRAINTS, cameraNeedsRestart, centerCropRect } from "./camera";

describe("centerCropRect", () => {
  it("memotong persegi di tengah bingkai lanskap", () => {
    expect(centerCropRect(1280, 720, 1)).toEqual({ sx: 280, sy: 0, size: 720 });
    expect(centerCropRect(1280, 720, 0.5)).toEqual({ sx: 460, sy: 180, size: 360 });
  });
  it("memotong persegi di tengah bingkai potret", () => {
    expect(centerCropRect(720, 1280, 1)).toEqual({ sx: 0, sy: 280, size: 720 });
  });
  it("menjaga porsi di rentang aman dan ukuran minimal 1", () => {
    expect(centerCropRect(100, 100, 5).size).toBe(100);
    expect(centerCropRect(100, 100, 0).size).toBe(10);
    expect(centerCropRect(0, 0).size).toBe(1);
  });
});

describe("cameraNeedsRestart", () => {
  it("true bila tidak ada trek atau semua trek sudah berhenti", () => {
    expect(cameraNeedsRestart(null)).toBe(true);
    expect(cameraNeedsRestart([])).toBe(true);
    expect(cameraNeedsRestart([{ readyState: "ended" }])).toBe(true);
  });
  it("false bila ada trek yang masih hidup", () => {
    expect(cameraNeedsRestart([{ readyState: "live" }])).toBe(false);
    expect(cameraNeedsRestart([{ readyState: "ended" }, { readyState: "live" }])).toBe(false);
  });
});

describe("CAMERA_CONSTRAINTS", () => {
  it("meminta kamera belakang dengan lebar ideal 1280", () => {
    const video = CAMERA_CONSTRAINTS.video as MediaTrackConstraints;
    expect(video.facingMode).toBe("environment");
    expect(video.width).toEqual({ ideal: 1280 });
  });
});
