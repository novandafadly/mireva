import { describe, expect, it } from "vitest";
import { assertLocalDbTarget, isLocalHostUrl } from "../../scripts/test-db-guard.mjs";

describe("test-db non-prod guard", () => {
  it("mengizinkan host loopback (localhost, 127.0.0.1, ::1)", () => {
    expect(isLocalHostUrl("http://127.0.0.1:54321")).toBe(true);
    expect(isLocalHostUrl("http://localhost:54321")).toBe(true);
    expect(isLocalHostUrl("postgresql://postgres:postgres@127.0.0.1:54322/postgres")).toBe(true);
    expect(isLocalHostUrl("postgresql://postgres:postgres@[::1]:54322/postgres")).toBe(true);
  });

  it("menolak host non-lokal atau URL tidak valid", () => {
    expect(isLocalHostUrl("https://api.example.com")).toBe(false);
    expect(isLocalHostUrl("https://xyz.supabase.co")).toBe(false);
    expect(isLocalHostUrl("postgresql://postgres:secret@10.0.0.5:5432/postgres")).toBe(false);
    expect(isLocalHostUrl("not-a-url")).toBe(false);
  });

  it("meloloskan env kosong atau lokal tanpa argumen remote", () => {
    expect(() => assertLocalDbTarget({}, [])).not.toThrow();
    expect(() =>
      assertLocalDbTarget(
        {
          SUPABASE_URL: "http://127.0.0.1:54321",
          NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54321",
          DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
        },
        ["--db-url", "postgresql://postgres:postgres@127.0.0.1:54322/postgres"],
      ),
    ).not.toThrow();
  });

  it("menolak env yang menunjuk ke host produksi/non-lokal", () => {
    expect(() => assertLocalDbTarget({ SUPABASE_URL: "https://api.example.com" }, [])).toThrow(
      /non-lokal/i,
    );
    expect(() =>
      assertLocalDbTarget({ NEXT_PUBLIC_SUPABASE_URL: "https://prod.example.com" }, []),
    ).toThrow(/non-lokal/i);
    expect(() =>
      assertLocalDbTarget({ SUPABASE_DB_URL: "postgresql://u:p@db.example.com:5432/postgres" }, []),
    ).toThrow(/non-lokal/i);
    expect(() =>
      assertLocalDbTarget({ DATABASE_URL: "postgresql://u:p@192.168.1.20:5432/postgres" }, []),
    ).toThrow(/non-lokal/i);
  });

  it("menolak flag --linked, --db-url, dan --remote non-lokal", () => {
    expect(() => assertLocalDbTarget({}, ["--linked"])).toThrow(/--linked/i);
    expect(() =>
      assertLocalDbTarget({}, ["--db-url", "postgresql://u:p@prod.example.com:5432/postgres"]),
    ).toThrow(/non-lokal/i);
    expect(() =>
      assertLocalDbTarget({}, ["--db-url=postgresql://u:p@prod.example.com:5432/postgres"]),
    ).toThrow(/non-lokal/i);
    expect(() =>
      assertLocalDbTarget({}, ["--remote=postgresql://u:p@prod.example.com:5432/postgres"]),
    ).toThrow(/non-lokal/i);
    expect(() => assertLocalDbTarget({}, ["--remote"])).toThrow(/non-lokal/i);
  });
});
