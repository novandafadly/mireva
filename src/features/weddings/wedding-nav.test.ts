import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { BottomNav, isActive, type NavItem } from "./wedding-nav";

vi.mock("next/navigation", () => ({ usePathname: () => "/w/1/checklist" }));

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

describe("BottomNav", () => {
  const items: NavItem[] = [
    { key: "dashboard", href: "/w/1/dasbor", label: "Beranda" },
    { key: "checklist", href: "/w/1/checklist", label: "Tugas" },
    { key: "budget", href: "/w/1/anggaran", label: "Budget" },
  ];
  const html = renderToStaticMarkup(createElement(BottomNav, { items, label: "Menu utama" }));

  it("hanya satu item bertanda halaman aktif", () => {
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(
      /aria-current="page"[^>]*href="\/w\/1\/checklist"|href="\/w\/1\/checklist"[^>]*aria-current="page"/,
    );
  });

  it("bilah melayang berbentuk pil gelap, item aktif berwarna merek", () => {
    expect(html).toMatch(/<nav[^>]*class="[^"]*rounded-full[^"]*bg-nav/);
    expect(html).toMatch(/aria-current="page"[^>]*class="[^"]*bg-primary/);
  });
});
