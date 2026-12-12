import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  assertCan,
  assertWithinLimit,
  can,
  ENTITLEMENT_KEYS,
  EntitlementError,
  hasWatermark,
  limit,
} from "./entitlements";

const wedding = {
  limits: {
    "guests.max": 100,
    "sessions.max": 2,
    "members.max": 2,
    "invitation.watermark": true,
    "checkin.enabled": false,
  },
};

describe("limit", () => {
  it("membaca batas angka dari snapshot wedding", () => {
    expect(limit(wedding, "guests.max")).toBe(100);
  });

  it("kunci yang tidak ada berarti 0, sama seperti private.wedding_limit", () => {
    expect(limit(wedding, "ai.monthly_tokens")).toBe(0);
    expect(limit({ limits: {} }, "guests.max")).toBe(0);
  });

  it("nilai yang bukan integer tidak negatif berarti 0", () => {
    expect(limit({ limits: { "guests.max": "banyak" } }, "guests.max")).toBe(0);
    expect(limit({ limits: { "guests.max": -5 } }, "guests.max")).toBe(0);
    expect(limit({ limits: { "guests.max": 10.5 } }, "guests.max")).toBe(0);
  });

  it("limits yang bukan objek berarti 0", () => {
    expect(limit({ limits: null }, "guests.max")).toBe(0);
    expect(limit({ limits: "rusak" }, "guests.max")).toBe(0);
  });
});

describe("can", () => {
  it("membaca fitur boolean", () => {
    expect(can(wedding, "invitation.watermark")).toBe(true);
    expect(can(wedding, "checkin.enabled")).toBe(false);
  });

  it("kunci yang tidak ada berarti tidak boleh", () => {
    expect(can(wedding, "album.enabled")).toBe(false);
  });

  it("hanya true yang berarti boleh", () => {
    expect(can({ limits: { "checkin.enabled": "true" } }, "checkin.enabled")).toBe(false);
    expect(can({ limits: { "checkin.enabled": 1 } }, "checkin.enabled")).toBe(false);
  });
});

describe("hasWatermark", () => {
  it("gagal-tertutup (menampilkan watermark) bila kunci hilang atau rusak", () => {
    expect(hasWatermark({ limits: {} })).toBe(true);
    expect(hasWatermark({ limits: null })).toBe(true);
    expect(hasWatermark({ limits: { "invitation.watermark": true } })).toBe(true);
    expect(hasWatermark({ limits: { "invitation.watermark": false } })).toBe(false);
  });
});

describe("assertCan", () => {
  it("diam bila boleh", () => {
    expect(() => assertCan(wedding, "invitation.watermark")).not.toThrow();
  });

  it("melempar EntitlementError yang menyebut kuncinya", () => {
    expect(() => assertCan(wedding, "checkin.enabled")).toThrow(EntitlementError);
    try {
      assertCan(wedding, "checkin.enabled");
    } catch (error) {
      expect((error as EntitlementError).key).toBe("checkin.enabled");
    }
  });
});

describe("assertWithinLimit", () => {
  it("mengizinkan penambahan selama masih di bawah batas", () => {
    expect(() => assertWithinLimit(wedding, "members.max", 1)).not.toThrow();
  });

  it("menolak penambahan saat jumlah sudah mencapai batas", () => {
    expect(() => assertWithinLimit(wedding, "members.max", 2)).toThrow(EntitlementError);
  });

  it("menghitung penambahan lebih dari satu", () => {
    expect(() => assertWithinLimit(wedding, "guests.max", 90, 10)).not.toThrow();
    expect(() => assertWithinLimit(wedding, "guests.max", 90, 11)).toThrow(EntitlementError);
  });
});

describe("paritas entitlement TS↔SQL", () => {
  function readMigration(name: string) {
    return readFileSync(resolve(process.cwd(), "supabase/migrations", name), "utf8");
  }

  it("seed public.plans ditambah migrasi billing cocok persis dengan ENTITLEMENT_KEYS", () => {
    const sql = readMigration("20261116000100_accounts_and_weddings.sql");
    const seedBlock = sql.match(/insert into public\.plans[\s\S]*?;/)?.[0] ?? "";
    const seeds = [...seedBlock.matchAll(/\('(\w+)',\s*'[^']*',\s*\w+,\s*'(\{[\s\S]*?\})'\)/g)].map(
      (m) => ({
        key: m[1],
        base: JSON.parse(m[2]) as Record<string, unknown>,
      }),
    );
    expect(seeds.length).toBeGreaterThanOrEqual(3);

    // Migrasi lanjutan menambah kunci lewat `limits || '{...}'` per paket.
    const billing = readMigration("20261203000200_billing_and_paywall.sql");
    const extensions = new Map<string, Record<string, unknown>>();
    for (const m of billing.matchAll(
      /update public\.plans set limits = limits \|\| '(\{[^']*\})'[\s\S]*?where key = '(\w+)'/g,
    )) {
      extensions.set(m[2], JSON.parse(m[1]) as Record<string, unknown>);
    }

    const expectedKeys = [...ENTITLEMENT_KEYS].sort();
    for (const seed of seeds) {
      const merged = { ...seed.base, ...(extensions.get(seed.key) ?? {}) };
      expect(Object.keys(merged).sort(), `paket ${seed.key}`).toEqual(expectedKeys);
    }
  });
});
