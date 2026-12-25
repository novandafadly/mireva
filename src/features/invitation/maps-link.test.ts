import { describe, expect, it } from "vitest";
import { resolveMapsUrl } from "./maps-link";

describe("resolveMapsUrl", () => {
  it("memakai tautan pemilik bila diisi", () => {
    expect(resolveMapsUrl(" https://maps.app.goo.gl/abc ", "Gedung A", "Jl. Mawar 1")).toBe(
      "https://maps.app.goo.gl/abc",
    );
  });

  it("membuat pencarian dari nama dan alamat bila kosong", () => {
    const url = resolveMapsUrl("", "Gedung Serbaguna", "Jl. Mawar No. 1, Bandung");
    expect(url).toBe(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Gedung Serbaguna, Jl. Mawar No. 1, Bandung")}`,
    );
  });

  it("cukup nama atau cukup alamat", () => {
    expect(resolveMapsUrl("", "Gedung A", "")).toContain("query=Gedung%20A");
    expect(resolveMapsUrl("", "", "Jl. Mawar 1")).toContain("query=Jl.%20Mawar%201");
  });

  it("kosong bila tidak ada apa pun", () => {
    expect(resolveMapsUrl("", "  ", "")).toBe("");
  });
});
