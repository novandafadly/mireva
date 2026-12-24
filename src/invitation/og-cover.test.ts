import { describe, expect, it, vi } from "vitest";
import { fetchSafeOgCoverDataUrl, isSafePublicHttpsUrl } from "./og-cover";

describe("isSafePublicHttpsUrl", () => {
  it("mengizinkan URL https publik normal", () => {
    expect(isSafePublicHttpsUrl("https://cdn.example.com/cover.jpg")).toBe(true);
    expect(isSafePublicHttpsUrl("https://storage.example.id/bucket/hero.png")).toBe(true);
  });

  it("menolak http, host lokal, IP privat, dan URL tak valid", () => {
    expect(isSafePublicHttpsUrl("http://cdn.example.com/cover.jpg")).toBe(false);
    expect(isSafePublicHttpsUrl("https://localhost/cover.jpg")).toBe(false);
    expect(isSafePublicHttpsUrl("https://127.0.0.1/cover.jpg")).toBe(false);
    expect(isSafePublicHttpsUrl("https://10.0.0.5/cover.jpg")).toBe(false);
    expect(isSafePublicHttpsUrl("https://192.168.1.1/cover.jpg")).toBe(false);
    expect(isSafePublicHttpsUrl("https://172.16.0.1/cover.jpg")).toBe(false);
    expect(isSafePublicHttpsUrl("https://169.254.169.254/latest/meta-data")).toBe(false);
    expect(isSafePublicHttpsUrl("https://[::1]/cover.jpg")).toBe(false);
    expect(isSafePublicHttpsUrl("https://service.internal/img.png")).toBe(false);
    expect(isSafePublicHttpsUrl("not-a-url")).toBe(false);
    expect(isSafePublicHttpsUrl("")).toBe(false);
  });
});

describe("fetchSafeOgCoverDataUrl", () => {
  it("mengubah respons JPEG publik menjadi data URL base64", async () => {
    const fakeBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(fakeBytes, {
        status: 200,
        headers: { "content-type": "image/jpeg; charset=binary" },
      }),
    );
    const result = await fetchSafeOgCoverDataUrl("https://cdn.example.com/cover.jpg", fetchMock);
    expect(result).toBe(`data:image/jpeg;base64,${Buffer.from(fakeBytes).toString("base64")}`);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("mengembalikan null untuk mime non-JPEG/PNG (mis. SVG/WebP) atau gagal jaringan", async () => {
    const svgFetch = vi
      .fn()
      .mockResolvedValue(
        new Response("<svg/>", { status: 200, headers: { "content-type": "image/svg+xml" } }),
      );
    expect(await fetchSafeOgCoverDataUrl("https://cdn.example.com/a.svg", svgFetch)).toBeNull();

    const failFetch = vi.fn().mockRejectedValue(new Error("timeout"));
    expect(await fetchSafeOgCoverDataUrl("https://cdn.example.com/a.jpg", failFetch)).toBeNull();

    expect(await fetchSafeOgCoverDataUrl("http://127.0.0.1/a.jpg", svgFetch)).toBeNull();
  });

  it("mengembalikan null bila ukuran gambar melewati batas 2 MB", async () => {
    const bigFetch = vi.fn().mockResolvedValue(
      new Response("x", {
        status: 200,
        headers: { "content-type": "image/png", "content-length": String(3 * 1024 * 1024) },
      }),
    );
    expect(await fetchSafeOgCoverDataUrl("https://cdn.example.com/huge.png", bigFetch)).toBeNull();
  });
});
