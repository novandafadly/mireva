import { describe, expect, it, vi } from "vitest";
import {
  CREW_CACHE_NAME,
  PRIVATE_CACHE_NAMES,
  clearPrivateCaches,
  crewWarmupUrls,
  isCrewShellRequest,
  isPrivateRequest,
  warmCrewPages,
} from "./sw-cache-rules";

const req = (path: string, sameOrigin = true) => ({
  url: new URL(path, "https://app.example.test"),
  sameOrigin,
});

describe("isPrivateRequest", () => {
  it.each([
    "/app",
    "/app/w/abc/tamu",
    "/app/w/abc/tamu?q=budi",
    "/api/crew/guests",
    "/api/public/rsvp",
    "/auth/callback",
    "/gabung/token123",
    "/masuk",
    "/daftar",
    "/lupa-sandi",
    "/atur-sandi",
    "/u/rina-dimas?to=TOKEN",
    "/u/rina-dimas/kado?to=TOKEN",
  ])("%s tidak boleh disimpan", (path) => {
    expect(isPrivateRequest(req(path))).toBe(true);
  });

  it.each(["/", "/harga", "/privasi", "/u/rina-dimas", "/u/rina-dimas/album", "/contoh"])(
    "%s publik dan boleh di-cache",
    (path) => {
      expect(isPrivateRequest(req(path))).toBe(false);
    },
  );

  it("awalan mirip tidak ikut tertangkap", () => {
    expect(isPrivateRequest(req("/application"))).toBe(false);
    expect(isPrivateRequest(req("/apix"))).toBe(false);
  });

  it("permintaan lintas origin bukan urusan aturan ini", () => {
    expect(isPrivateRequest(req("/app/w/abc", false))).toBe(false);
  });
});

describe("isCrewShellRequest", () => {
  it("mengenali halaman crew, dan hanya itu", () => {
    expect(isCrewShellRequest(req("/crew/TOKEN"))).toBe(true);
    expect(isCrewShellRequest(req("/crew/TOKEN/scan"))).toBe(true);
    expect(isCrewShellRequest(req("/crewx"))).toBe(false);
    expect(isCrewShellRequest(req("/app/w/abc/hari-h/crew"))).toBe(false);
    expect(isCrewShellRequest(req("/api/crew/guests"))).toBe(false);
  });

  it("rute pribadi dan cangkang crew tidak pernah tumpang tindih", () => {
    for (const path of ["/crew/T", "/crew/T/scan", "/app/w/x", "/api/crew/guests"]) {
      expect(isPrivateRequest(req(path)) && isCrewShellRequest(req(path))).toBe(false);
    }
  });
});

function fakeStorage(initial: string[]) {
  const names = new Set(initial);
  const puts: { cache: string; url: string }[] = [];
  return {
    names,
    puts,
    storage: {
      keys: async () => [...names],
      delete: async (name: string) => names.delete(name),
      open: async (name: string) => ({
        put: async (url: string) => {
          names.add(name);
          puts.push({ cache: name, url });
        },
      }),
    },
  };
}

describe("clearPrivateCaches", () => {
  it("menghapus cache pribadi dan membiarkan cache crew serta aset publik", async () => {
    const fake = fakeStorage([...PRIVATE_CACHE_NAMES, CREW_CACHE_NAME, "next-static-js-assets"]);
    const removed = await clearPrivateCaches(fake.storage);
    expect(removed.sort()).toEqual([...PRIVATE_CACHE_NAMES].sort());
    expect([...fake.names].sort()).toEqual([CREW_CACHE_NAME, "next-static-js-assets"].sort());
  });

  it("hanya menyentuh CacheStorage: antrean check-in di IndexedDB tidak tersentuh", async () => {
    const deleteDatabase = vi.fn();
    vi.stubGlobal("indexedDB", { deleteDatabase });
    await clearPrivateCaches(fakeStorage([...PRIVATE_CACHE_NAMES]).storage);
    expect(deleteDatabase).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe("warmCrewPages", () => {
  it("menyimpan semua halaman crew ke cache crew sebelum luring", async () => {
    const fake = fakeStorage([]);
    const stored = await warmCrewPages("TOKEN", fake.storage, async () => new Response("ok"));
    expect(stored).toBe(crewWarmupUrls("TOKEN").length);
    expect(fake.puts.every((p) => p.cache === CREW_CACHE_NAME)).toBe(true);
    expect(fake.puts.map((p) => p.url)).toContain("/crew/TOKEN/scan");
  });

  it("satu halaman gagal tidak menghentikan yang lain, dan respons galat tidak disimpan", async () => {
    const fake = fakeStorage([]);
    const urls = crewWarmupUrls("TOKEN");
    const stored = await warmCrewPages("TOKEN", fake.storage, async (url) => {
      if (url === urls[1]) throw new TypeError("Failed to fetch");
      if (url === urls[2]) return new Response("nope", { status: 500 });
      return new Response("ok");
    });
    expect(stored).toBe(urls.length - 2);
    expect(fake.puts.map((p) => p.url)).not.toContain(urls[1]);
    expect(fake.puts.map((p) => p.url)).not.toContain(urls[2]);
  });

  it("token dengan karakter khusus di-encode", () => {
    expect(crewWarmupUrls("a/b c")[0]).toBe("/crew/a%2Fb%20c");
  });
});
