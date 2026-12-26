import { describe, expect, it } from "vitest";
import { turnstileMisconfigured } from "./turnstile-config";

describe("turnstileMisconfigured", () => {
  it("false bila tidak memakai Turnstile sama sekali", () => {
    expect(turnstileMisconfigured({})).toBe(false);
    expect(turnstileMisconfigured({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site" })).toBe(false);
  });
  it("true bila rahasia ada tetapi kunci situs kosong", () => {
    expect(turnstileMisconfigured({ TURNSTILE_SECRET_KEY: "secret" })).toBe(true);
    expect(
      turnstileMisconfigured({ TURNSTILE_SECRET_KEY: "secret", TURNSTILE_SITE_KEY: "  " }),
    ).toBe(true);
  });
  it("false bila kedua kunci ada, dari variabel runtime atau publik", () => {
    expect(
      turnstileMisconfigured({ TURNSTILE_SECRET_KEY: "secret", TURNSTILE_SITE_KEY: "site" }),
    ).toBe(false);
    expect(
      turnstileMisconfigured({
        TURNSTILE_SECRET_KEY: "secret",
        NEXT_PUBLIC_TURNSTILE_SITE_KEY: "site",
      }),
    ).toBe(false);
  });
});
