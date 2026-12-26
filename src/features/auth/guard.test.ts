import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

import { authRateLimitChecks } from "./guard";

const keys = (action: Parameters<typeof authRateLimitChecks>[0], email: string, ip: string) =>
  authRateLimitChecks(action, email, ip).map((check) => check.key);

describe("authRateLimitChecks", () => {
  it("masuk: percobaan salah dari satu IP tidak menahan email yang sama dari IP lain", () => {
    const attacker = keys("signin", "rina@example.com", "203.0.113.9");
    const owner = keys("signin", "rina@example.com", "198.51.100.4");
    const attackerEmailKey = attacker.find((key) => key.includes("email"));
    const ownerEmailKey = owner.find((key) => key.includes("email"));
    expect(attackerEmailKey).toBeDefined();
    expect(attackerEmailKey).not.toBe(ownerEmailKey);
  });

  it("masuk: tetap ada batas per IP", () => {
    expect(keys("signin", "rina@example.com", "203.0.113.9")).toContain(
      "auth:signin:ip:203.0.113.9",
    );
  });

  it("masuk: email dinormalisasi supaya huruf besar tidak menghindari batas", () => {
    expect(keys("signin", " Rina@Example.com ", "203.0.113.9")).toEqual(
      keys("signin", "rina@example.com", "203.0.113.9"),
    );
  });

  it.each(["signup", "reset", "resend"] as const)(
    "%s: batas per email tetap sama untuk semua IP",
    (action) => {
      const a = keys(action, "rina@example.com", "203.0.113.9");
      const b = keys(action, "rina@example.com", "198.51.100.4");
      expect(a.find((key) => key.includes("email"))).toBe(b.find((key) => key.includes("email")));
    },
  );
});
