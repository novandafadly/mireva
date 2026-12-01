import { describe, expect, it } from "vitest";
import { isActive, type NavItem } from "./wedding-nav";

const budget: NavItem = { key: "budget", href: "/w/1/anggaran", label: "Anggaran" };
const payments: NavItem = {
  key: "payments",
  href: "/w/1/anggaran/pembayaran",
  label: "Pembayaran",
};

describe("isActive", () => {
  it("Anggaran aktif hanya di halamannya sendiri", () => {
    expect(isActive(budget, "/w/1/anggaran")).toBe(true);
    expect(isActive(budget, "/w/1/anggaran/")).toBe(true);
    expect(isActive(budget, "/w/1/anggaran/pembayaran")).toBe(false);
  });

  it("Pembayaran aktif di jalurnya, bukan di Anggaran", () => {
    expect(isActive(payments, "/w/1/anggaran/pembayaran")).toBe(true);
    expect(isActive(payments, "/w/1/anggaran")).toBe(false);
  });

  it("Pengaturan aktif hanya di halamannya sendiri, bukan di Anggota", () => {
    const settings: NavItem = { key: "settings", href: "/w/1/pengaturan", label: "Pengaturan" };
    const members: NavItem = { key: "members", href: "/w/1/pengaturan/anggota", label: "Anggota" };
    expect(isActive(settings, "/w/1/pengaturan")).toBe(true);
    expect(isActive(settings, "/w/1/pengaturan/anggota")).toBe(false);
    expect(isActive(members, "/w/1/pengaturan/anggota")).toBe(true);
  });
});
