import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { brand } from "@/config/brand";

const root = process.cwd();
const read = (relativePath: string) => readFileSync(resolve(root, relativePath), "utf8");

describe("paritas supabase/config.toml dan hardening CI (#12)", () => {
  it("menyamakan konfigurasi auth & storage lokal dengan produksi (OPS-09)", () => {
    const config = read("supabase/config.toml");
    const compose = read(`infra/supabase/compose.${brand.name.toLowerCase()}.yml`);

    expect(compose).toContain('GOTRUE_PASSWORD_MIN_LENGTH: "8"');
    expect(config).toMatch(/^minimum_password_length\s*=\s*8\b/m);

    expect(compose).toContain("FILE_SIZE_LIMIT: 10485760");
    expect(config).toMatch(/^file_size_limit\s*=\s*"10MiB"/m);

    const s3Section = config.match(/\[storage\.s3_protocol\][\s\S]*?(?=\n\[|$)/)?.[0] ?? "";
    expect(s3Section).toMatch(/^enabled\s*=\s*false\b/m);

    const emailSection = config.match(/\[auth\.email\][\s\S]*?(?=\n\[|$)/)?.[0] ?? "";
    expect(emailSection).toMatch(/^enable_confirmations\s*=\s*true\b/m);
  });

  it("menetapkan permissions: contents: read di level workflow ci.yml (SEC-08)", () => {
    const ci = read(".github/workflows/ci.yml");
    expect(ci).toMatch(/^permissions:\s*\n\s+contents:\s*read\b/m);
    expect(ci).toContain("supabase db advisors");
    expect(ci).toContain("database.types.ts");
  });
});
