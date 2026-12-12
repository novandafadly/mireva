import { describe, expect, it } from "vitest";
import { imageMetaSchema, isMoodboardPath, moodboardPath, MOODBOARD_MIME_TYPES } from "./schema";

const W = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const F = "33333333-3333-4333-8333-333333333333";

describe("moodboardPath", () => {
  it("membentuk path di folder moodboard milik wedding", () => {
    expect(moodboardPath(W, B, F, "image/jpeg")).toBe(`${W}/moodboard/${B}/${F}.jpg`);
    expect(moodboardPath(W, B, F, "image/webp")).toBe(`${W}/moodboard/${B}/${F}.webp`);
  });

  it("isMoodboardPath menolak wedding/papan lain dan path traversal", () => {
    const ok = moodboardPath(W, B, F, "image/png");
    expect(isMoodboardPath(ok, W, B)).toBe(true);
    expect(isMoodboardPath(ok, B, B)).toBe(false);
    expect(isMoodboardPath(ok, W, F)).toBe(false);
    expect(isMoodboardPath(`${W}/moodboard/${B}/../x.jpg`, W, B)).toBe(false);
    expect(isMoodboardPath(`${W}/moodboard/${B}/${F}.svg`, W, B)).toBe(false);
  });
});

describe("imageMetaSchema", () => {
  it("hanya menerima jpeg/png/webp, maksimal 5 MB", () => {
    expect(MOODBOARD_MIME_TYPES).toEqual(["image/jpeg", "image/png", "image/webp"]);
    expect(imageMetaSchema.safeParse({ mimeType: "image/jpeg", size: 1000 }).success).toBe(true);
    expect(imageMetaSchema.safeParse({ mimeType: "image/svg+xml", size: 1000 }).success).toBe(
      false,
    );
    expect(
      imageMetaSchema.safeParse({ mimeType: "image/jpeg", size: 6 * 1024 * 1024 }).success,
    ).toBe(false);
    expect(imageMetaSchema.safeParse({ mimeType: "image/jpeg", size: 0 }).success).toBe(false);
  });
});
