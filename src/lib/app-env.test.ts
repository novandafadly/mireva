import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { resolveAppEnv } from "./app-env";

describe("resolveAppEnv", () => {
  it("memakai nilai eksplisit bila sah", () => {
    expect(resolveAppEnv({ NEXT_PUBLIC_APP_ENV: "staging", NODE_ENV: "production" })).toBe(
      "staging",
    );
  });
  it("jatuh ke production atau local menurut NODE_ENV", () => {
    expect(resolveAppEnv({ NODE_ENV: "production" })).toBe("production");
    expect(resolveAppEnv({ NODE_ENV: "development" })).toBe("local");
    expect(resolveAppEnv({ NEXT_PUBLIC_APP_ENV: "nonsense", NODE_ENV: "production" })).toBe(
      "production",
    );
  });
});

describe("bundel klien", () => {
  it("modul yang diimpor kode klien tidak menarik Zod", () => {
    const root = join(__dirname, "..");
    for (const file of ["lib/app-env.ts", "instrumentation-client.ts"]) {
      expect(readFileSync(join(root, file), "utf8")).not.toMatch(/from "zod"|from "@\/lib\/env"/);
    }
  });
});
