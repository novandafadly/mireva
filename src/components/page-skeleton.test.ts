import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PageSkeleton } from "./page-skeleton";

describe("PageSkeleton", () => {
  const html = renderToStaticMarkup(createElement(PageSkeleton, { label: "Memuat…" }));

  it("membacakan satu pesan status dan menyembunyikan kerangka dari pembaca layar", () => {
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("Memuat…");
    expect(html).toContain('aria-hidden="true"');
  });

  it("berdenyut hanya saat gerak tidak dikurangi", () => {
    expect(html).toContain("motion-safe:animate-pulse");
    expect(html).not.toMatch(/(^|[\s"])animate-pulse/);
  });
});
