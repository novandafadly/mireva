import { describe, expect, it } from "vitest";
import { inviteShareUrl } from "./invite-share";

describe("inviteShareUrl", () => {
  it("memuat pesan dan link yang di-encode", () => {
    const url = inviteShareUrl("https://example.test/gabung/abc", "Ikut bantu ya");
    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
    const text = decodeURIComponent(url.split("text=")[1]!);
    expect(text).toBe("Ikut bantu ya\nhttps://example.test/gabung/abc");
  });
});
