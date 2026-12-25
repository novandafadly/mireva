import { describe, expect, it } from "vitest";
import type { AccessContext } from "@/features/members/access";
import {
  filterByAccess,
  filterTopNavByAccess,
  sanitizeSearchQuery,
  stepActiveIndex,
} from "./command-helpers";

const ownerCtx: AccessContext = { role: "owner", status: "active", permissions: {} };
const guestOnlyCtx: AccessContext = {
  role: "collaborator",
  status: "active",
  permissions: { guests: "view", invitation: "none", budget: "none", vendors: "none" },
};
const inviteAndGuestCtx: AccessContext = {
  role: "collaborator",
  status: "active",
  permissions: { guests: "view", invitation: "view" },
};

describe("filterByAccess", () => {
  const entries = [
    { href: "/dasbor", label: "Dasbor" },
    { href: "/anggaran", label: "Anggaran", requiredModules: ["budget" as const] },
    { href: "/tamu", label: "Tamu", requiredModules: ["guests" as const] },
    {
      href: "/undangan/kirim",
      label: "Kirim WA",
      requiredModules: ["invitation" as const, "guests" as const],
    },
  ];

  it("owner melihat semua entri", () => {
    expect(filterByAccess(entries, ownerCtx)).toHaveLength(4);
  });

  it("kolaborator hanya melihat entri tanpa batas modul atau yang semua modulnya boleh dilihat", () => {
    expect(filterByAccess(entries, guestOnlyCtx).map((e) => e.href)).toEqual(["/dasbor", "/tamu"]);
    expect(filterByAccess(entries, inviteAndGuestCtx).map((e) => e.href)).toEqual([
      "/dasbor",
      "/tamu",
      "/undangan/kirim",
    ]);
  });

  it("saat konteks belum ada, hanya menampilkan entri umum tanpa modul khusus", () => {
    expect(filterByAccess(entries, null).map((e) => e.href)).toEqual(["/dasbor"]);
  });
});

describe("sanitizeSearchQuery", () => {
  it("membersihkan spasi, wildcard SQL, dan karakter sintaks PostgREST", () => {
    expect(sanitizeSearchQuery("  Budi%_(test),\\  ")).toBe("Budi test");
    expect(sanitizeSearchQuery("a".repeat(80))).toHaveLength(60);
    expect(sanitizeSearchQuery("   ")).toBe("");
  });
});

describe("stepActiveIndex", () => {
  it("berputar maju dan mundur melewati batas daftar", () => {
    expect(stepActiveIndex(0, 1, 3)).toBe(1);
    expect(stepActiveIndex(2, 1, 3)).toBe(0);
    expect(stepActiveIndex(0, -1, 3)).toBe(2);
    expect(stepActiveIndex(-1, -1, 3)).toBe(2);
    expect(stepActiveIndex(-1, 1, 3)).toBe(0);
    expect(stepActiveIndex(0, 1, 0)).toBe(-1);
  });
});

describe("filterTopNavByAccess", () => {
  const top = [
    { key: "dashboard" },
    { key: "checklist" },
    { key: "budget" },
    { key: "vendors" },
    { key: "guests" },
  ];
  const groupOf = { checklist: "agenda", budget: "budget", vendors: "vendors", guests: "guests" };
  const groups = [
    { key: "agenda", links: [{ requiredModules: ["planning"] as const }] },
    { key: "budget", links: [{ requiredModules: ["budget"] as const }] },
    { key: "vendors", links: [{ requiredModules: ["vendors"] as const }] },
    {
      key: "guests",
      links: [
        { requiredModules: ["guests"] as const },
        { requiredModules: ["invitation"] as const },
        { requiredModules: ["event_day"] as const },
      ],
    },
  ];
  const keys = (ctx: AccessContext | null) =>
    filterTopNavByAccess(top, groupOf, groups, ctx).map((i) => i.key);

  it("kolaborator dengan izin tamu saja hanya melihat Beranda dan Tamu", () => {
    expect(
      keys({ role: "collaborator", status: "active", permissions: { guests: "view" } }),
    ).toEqual(["dashboard", "guests"]);
  });

  it("pemilik melihat semua menu", () => {
    expect(keys(ownerCtx)).toEqual(["dashboard", "checklist", "budget", "vendors", "guests"]);
  });

  it("izin hari H saja tetap memunculkan menu Tamu & Hari H", () => {
    expect(
      keys({ role: "collaborator", status: "active", permissions: { event_day: "edit" } }),
    ).toEqual(["dashboard", "guests"]);
  });

  it("tanpa izin apa pun hanya Beranda", () => {
    expect(keys({ role: "collaborator", status: "active", permissions: {} })).toEqual([
      "dashboard",
    ]);
  });
});
