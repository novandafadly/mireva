import { describe, expect, it } from "vitest";
import { sanitizeEmailLabel } from "./sanitize";

describe("sanitizeEmailLabel", () => {
  it("membuang baris baru dan karakter kontrol", () => {
    expect(sanitizeEmailLabel("Rina\r\nBcc: x@y.z\tDimas")).toBe("Rina Bcc: x@y.z Dimas");
  });

  it("membuang URL dan alamat www", () => {
    expect(sanitizeEmailLabel("Klik https://contoh.test/masuk sekarang")).toBe("Klik sekarang");
    expect(sanitizeEmailLabel("Cek www.contoh.test sekarang")).toBe("Cek sekarang");
    expect(sanitizeEmailLabel("http://a.b")).toBe("");
  });

  it("memendekkan ke batas dengan tanda elipsis", () => {
    const out = sanitizeEmailLabel("a".repeat(100), 20);
    expect([...out]).toHaveLength(20);
    expect(out.endsWith("…")).toBe(true);
  });

  it("merapikan spasi ganda dan menjaga nama biasa", () => {
    expect(sanitizeEmailLabel("  Rina   &  Dimas  ")).toBe("Rina & Dimas");
  });
});
