import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  BottomNav,
  SubNav,
  TopNav,
  isActive,
  isTopActive,
  type NavItem,
  type SubNavGroup,
  type TopNavItem,
} from "./wedding-nav";

let mockPathname = "/w/1/checklist";
vi.mock("next/navigation", () => ({ usePathname: () => mockPathname }));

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

describe("TopNav & SubNav (D-042)", () => {
  const topItems: TopNavItem[] = [
    { key: "dashboard", href: "/w/1/dasbor", label: "Beranda" },
    {
      key: "checklist",
      href: "/w/1/checklist",
      label: "Agenda",
      matchPrefixes: ["/w/1/checklist", "/w/1/moodboard"],
    },
    {
      key: "guests",
      href: "/w/1/tamu",
      label: "Tamu",
      matchPrefixes: ["/w/1/tamu", "/w/1/undangan"],
    },
  ];
  const subGroups: SubNavGroup[] = [
    {
      key: "guests",
      label: "Submenu Tamu",
      matchPrefixes: ["/w/1/tamu", "/w/1/undangan"],
      links: [
        { href: "/w/1/tamu", label: "Daftar Tamu", exact: true },
        { href: "/w/1/undangan", label: "Studio Undangan", exact: true },
      ],
    },
  ];

  it("isTopActive menyorot grup induk saat berada di sub-rute", () => {
    expect(isTopActive(topItems[1]!, "/w/1/moodboard")).toBe(true);
    expect(isTopActive(topItems[2]!, "/w/1/undangan/pratinjau")).toBe(true);
    expect(isTopActive(topItems[0]!, "/w/1/undangan")).toBe(false);
  });

  it("TopNav menandai satu item aktif dengan pil lime (bg-nav-active)", () => {
    mockPathname = "/w/1/undangan";
    const html = renderToStaticMarkup(createElement(TopNav, { items: topItems, label: "Utama" }));
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(
      /aria-current="page"[^>]*bg-nav-active|bg-nav-active[^>]*aria-current="page"/,
    );
  });

  it("SubNav hanya tampil bila berada di dalam grup yang cocok", () => {
    mockPathname = "/w/1/dasbor";
    expect(renderToStaticMarkup(createElement(SubNav, { groups: subGroups }))).toBe("");

    mockPathname = "/w/1/undangan";
    const html = renderToStaticMarkup(createElement(SubNav, { groups: subGroups }));
    expect(html).toContain("Studio Undangan");
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });
});

describe("BottomNav", () => {
  const items: NavItem[] = [
    { key: "dashboard", href: "/w/1/dasbor", label: "Beranda" },
    { key: "checklist", href: "/w/1/checklist", label: "Agenda" },
    { key: "budget", href: "/w/1/anggaran", label: "Anggaran" },
  ];

  it("hanya satu item bertanda halaman aktif dengan pil lime di atas bilah plum gelap", () => {
    mockPathname = "/w/1/checklist";
    const html = renderToStaticMarkup(createElement(BottomNav, { items, label: "Menu utama" }));
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/<nav[^>]*class="[^"]*rounded-full[^"]*bg-nav/);
    expect(html).toMatch(/aria-current="page"[^>]*class="[^"]*bg-nav-active/);
  });
});
