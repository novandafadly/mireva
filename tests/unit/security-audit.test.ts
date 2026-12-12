import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { fileNameSchema } from "@/features/attachments/schema";
import { WEDDING_STORAGE_BUCKETS } from "@/lib/storage-buckets";

const ROOT = process.cwd();

function listRouteFiles(dir: string): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listRouteFiles(full));
    } else if (entry.name === "route.ts") {
      files.push(full);
    }
  }
  return files;
}

describe("audit keamanan peluncuran (Modul 1.9)", () => {
  it("semua endpoint /api/public/* menerapkan rate limit dan Cache-Control: no-store", () => {
    const routes = listRouteFiles(path.join(ROOT, "src/app/api/public"));
    expect(routes.length).toBeGreaterThanOrEqual(2);

    for (const file of routes) {
      const content = readFileSync(file, "utf8");
      expect(content, `${file} wajib memanggil rate limiter`).toMatch(
        /checkRateLimit|checkRateLimits/,
      );
      expect(content, `${file} wajib menyetel no-store`).toMatch(/no-store/i);
    }
  });

  it("semua endpoint /api/crew/* menerapkan rate limit dan Cache-Control: no-store", () => {
    const routes = listRouteFiles(path.join(ROOT, "src/app/api/crew"));
    expect(routes.length).toBeGreaterThanOrEqual(3);

    for (const file of routes) {
      const content = readFileSync(file, "utf8");
      expect(content, `${file} wajib memanggil rate limiter`).toMatch(
        /checkRateLimit|checkRateLimits|authenticateCrewSession/,
      );
      expect(content, `${file} wajib menyetel no-store`).toMatch(/no-store/i);
    }

    const crewAuth = readFileSync(path.join(ROOT, "src/features/crew/auth.ts"), "utf8");
    const rateLimitPos = crewAuth.indexOf("checkRateLimit(");
    const verifyPinPos = crewAuth.indexOf("verifyPin(");
    expect(rateLimitPos).toBeGreaterThan(-1);
    expect(verifyPinPos).toBeGreaterThan(rateLimitPos);
  });

  it("next.config.ts memberlakukan CSP minimal (object-src, base-uri, frame-ancestors, form-action)", () => {
    const config = readFileSync(path.join(ROOT, "next.config.ts"), "utf8");
    const enforced = config.match(/key: "Content-Security-Policy", value: ([A-Z_]+)/);
    expect(enforced, "header CSP yang diberlakukan wajib ada").not.toBeNull();
    const constName = enforced![1];
    const body = config.slice(config.indexOf(`const ${constName}`));
    for (const directive of [
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'none'",
      "form-action 'self'",
    ]) {
      expect(body.slice(0, 400)).toContain(directive);
    }
  });

  it("next.config.ts mengatur seluruh header keamanan global, CSP Report-Only, Permissions-Policy, dan X-Robots-Tag", () => {
    const config = readFileSync(path.join(ROOT, "next.config.ts"), "utf8");
    expect(config).toContain("Strict-Transport-Security");
    expect(config).toContain("X-Content-Type-Options");
    expect(config).toContain("X-Frame-Options");
    expect(config).toContain("Referrer-Policy");
    expect(config).toContain("Content-Security-Policy-Report-Only");
    expect(config).toContain("Permissions-Policy");
    expect(config).toContain("camera=(self)");
    expect(config).toContain("noindex, nofollow");
    for (const routePrefix of [
      "/u/:path*",
      "/crew/:path*",
      "/gabung/:path*",
      "/layar/:path*",
      "/app/:path*",
    ]) {
      expect(config).toContain(routePrefix);
    }
  });

  it("WEDDING_STORAGE_BUCKETS mencakup bucket yang dipakai Fase 1 dan fileNameSchema menolak kontrol/path traversal", () => {
    expect(WEDDING_STORAGE_BUCKETS).toEqual(["wedding-files", "invitation-media"]);
    expect(fileNameSchema.safeParse("invoice-01.pdf").success).toBe(true);
    expect(fileNameSchema.safeParse("../secret.pdf").success).toBe(false);
    expect(fileNameSchema.safeParse("a/b.pdf").success).toBe(false);
    expect(fileNameSchema.safeParse("bad\r\nheader.pdf").success).toBe(false);
  });

  it("Dockerfile, CI deploy, dan .env.example menyertakan variabel Turnstile dan Anthropic", () => {
    const dockerfile = readFileSync(path.join(ROOT, "Dockerfile"), "utf8");
    const ci = readFileSync(path.join(ROOT, ".github/workflows/ci.yml"), "utf8");
    const envExample = readFileSync(path.join(ROOT, ".env.example"), "utf8");

    expect(dockerfile).toContain("ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY");
    expect(ci).toContain("NEXT_PUBLIC_TURNSTILE_SITE_KEY=");
    expect(envExample).toContain("ANTHROPIC_API_KEY=");
    expect(envExample).toContain("NEXT_PUBLIC_TURNSTILE_SITE_KEY=");
  });
});
