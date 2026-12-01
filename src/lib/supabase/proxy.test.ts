import { describe, expect, it } from "vitest";
import { signedInRedirectTarget } from "./proxy";

describe("signedInRedirectTarget", () => {
  it("mengarahkan ke /app bila parameter lanjut kosong", () => {
    expect(signedInRedirectTarget(new URLSearchParams())).toBe("/app");
  });

  it("menghormati parameter ?lanjut= yang aman", () => {
    expect(signedInRedirectTarget(new URLSearchParams("lanjut=/gabung/abc123"))).toBe(
      "/gabung/abc123",
    );
  });

  it("menolak URL eksternal atau protocol-relative pada ?lanjut=", () => {
    expect(signedInRedirectTarget(new URLSearchParams("lanjut=https://evil.example"))).toBe("/app");
    expect(signedInRedirectTarget(new URLSearchParams("lanjut=//evil.example"))).toBe("/app");
  });
});
