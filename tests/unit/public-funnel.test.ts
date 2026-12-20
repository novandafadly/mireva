import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const exists = (path: string) => existsSync(path);
const read = (path: string) => readFileSync(path, "utf8");

describe("konsistensi editorial pintu publik (Paket 1)", () => {
  it("komponen shell editorial bersama dan navigasi mobile tersedia", () => {
    expect(exists("src/features/landing/editorial-shell.tsx")).toBe(true);
    expect(exists("src/features/landing/mobile-nav.tsx")).toBe(true);

    const mobileNav = read("src/features/landing/mobile-nav.tsx");
    const shell = read("src/features/landing/editorial-shell.tsx");
    expect(mobileNav).toMatch(/aria-expanded/);
    expect(mobileNav).toMatch(/Escape/);
    expect(mobileNav).toMatch(/href="\/masuk"/);
    expect(shell).toMatch(/href:\s*"\/harga"/);
    expect(shell).toMatch(/<MobileNav[\s\S]*items=\{navItems\}/);
    expect(mobileNav).not.toMatch(/#[0-9a-fA-F]{6}\b/);
    expect(mobileNav).not.toMatch(/transition-all/);
  });

  it("halaman /harga, /privasi, /syarat, /status, dan AuthShell memakai gaya editorial tanpa bg-nav lama", () => {
    const pages = [
      "src/app/harga/page.tsx",
      "src/app/privasi/page.tsx",
      "src/app/syarat/page.tsx",
      "src/app/status/page.tsx",
    ];
    for (const file of pages) {
      const content = read(file);
      expect(content, file).toContain("EditorialPageShell");
      expect(content, file).not.toContain("bg-nav");
      expect(content, file).not.toContain("font-extrabold");
    }

    const authShell = read("src/features/auth/auth-shell.tsx");
    expect(authShell).toContain("lp-editorial");
    expect(authShell).toContain("BrandMark");
    expect(authShell).not.toContain("bg-nav");
    expect(authShell).not.toContain("font-extrabold");
    expect(authShell).toMatch(/href="\/harga"/);
  });

  it("halaman utama / memakai EditorialHeader, EditorialFooter, dan tautan navigasi mobile", () => {
    const home = read("src/app/page.tsx");
    expect(home).toContain("EditorialHeader");
    expect(home).toContain("EditorialFooter");
    expect(home).toContain("showProgress");
  });

  it("root metadata dan opengraph-image tersedia untuk pratinjau tautan publik", () => {
    expect(exists("src/app/opengraph-image.tsx")).toBe(true);
    const og = read("src/app/opengraph-image.tsx");
    expect(og).toMatch(/width:\s*1200/);
    expect(og).toMatch(/height:\s*630/);
    expect(og).toContain("brand.name");
    expect(og).toContain("ImageResponse");

    const layout = read("src/app/layout.tsx");
    expect(layout).toContain("metadataBase");
    expect(layout).toContain("openGraph");
    expect(layout).toContain("summary_large_image");
    expect(layout).toContain("id_ID");
  });
});
