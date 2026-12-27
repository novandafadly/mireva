"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CalendarClock,
  CalendarDays,
  Camera,
  CreditCard,
  Gift,
  HeartHandshake,
  Images,
  LayoutDashboard,
  ListChecks,
  Mail,
  Package,
  QrCode,
  Settings,
  Shirt,
  Sparkles,
  Store,
  UserCheck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { EDGE_SHADOW_STYLE, scrollLeftToCenter } from "./nav-scroll";

export type NavKey =
  | "dashboard"
  | "checklist"
  | "customs"
  | "rundown"
  | "budget"
  | "payments"
  | "vendors"
  | "guests"
  | "sessions"
  | "invitation"
  | "registry"
  | "moodboard"
  | "seserahan"
  | "uniforms"
  | "album"
  | "thankYou"
  | "assistant"
  | "eventDay"
  | "settings"
  | "members";

const ICONS: Record<NavKey, LucideIcon> = {
  dashboard: LayoutDashboard,
  checklist: ListChecks,
  customs: BookOpen,
  rundown: CalendarClock,
  budget: Wallet,
  payments: CreditCard,
  vendors: Store,
  guests: UserCheck,
  sessions: CalendarDays,
  invitation: Mail,
  registry: Gift,
  moodboard: Images,
  seserahan: Package,
  uniforms: Shirt,
  album: Camera,
  thankYou: HeartHandshake,
  assistant: Sparkles,
  eventDay: QrCode,
  settings: Settings,
  members: Users,
};

export type NavItem = { key: NavKey; href: string; label: string; group?: string };

export type TopNavItem = NavItem & {
  matchPrefixes?: string[];
};

export type SubNavLink = {
  href: string;
  label: string;
  exact?: boolean;
};

export type SubNavGroup = {
  key: string;
  label: string;
  matchPrefixes: string[];
  links: SubNavLink[];
};

/** Anggaran & Pengaturan aktif hanya di halamannya sendiri (sub-rute punya item sendiri). */
export function isActive(item: NavItem, pathname: string) {
  if (item.key === "budget" || item.key === "settings") {
    return pathname.replace(/\/$/, "") === item.href;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function matchesPrefix(pathname: string, prefix: string, exact = false) {
  const clean = pathname.replace(/\/$/, "");
  if (exact) return clean === prefix;
  return clean === prefix || clean.startsWith(`${prefix}/`);
}

/** Cek apakah tab navigasi atas aktif termasuk seluruh sub-rute yang dikelompokkannya. */
export function isTopActive(item: TopNavItem, pathname: string) {
  if (item.matchPrefixes && item.matchPrefixes.length > 0) {
    return item.matchPrefixes.some((prefix) => matchesPrefix(pathname, prefix));
  }
  return isActive(item, pathname);
}

/** Bilah navigasi atas desktop (D-042): 5 menu utama dengan pil aktif lime. */
export function TopNav({ items, label }: { items: TopNavItem[]; label: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="hidden items-center gap-1 md:flex">
      {items.map((item) => {
        const active = isTopActive(item, pathname);
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex h-9 items-center rounded-full px-4 text-sm whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active
                ? "bg-nav-active font-semibold text-nav-active-foreground"
                : "font-medium text-foreground/80 hover:bg-muted hover:text-foreground",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Pita sub-nav kontekstual tipis untuk mengakses rute sekunder dalam 1 klik (D-042). */
export function SubNav({ groups }: { groups: SubNavGroup[] }) {
  const pathname = usePathname();
  const activeGroup = groups.find((group) =>
    group.matchPrefixes.some((prefix) => matchesPrefix(pathname, prefix)),
  );
  const navRef = useRef<HTMLElement>(null);

  // Tautan aktif digulir ke tengah supaya terlihat di layar sempit.
  useEffect(() => {
    const nav = navRef.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !active) return;
    nav.scrollLeft = scrollLeftToCenter({
      containerWidth: nav.clientWidth,
      scrollWidth: nav.scrollWidth,
      itemLeft: active.offsetLeft,
      itemWidth: active.offsetWidth,
    });
  }, [pathname, activeGroup?.key]);

  if (!activeGroup) return null;

  return (
    <div className="border-b border-border/80 bg-background/80">
      <nav
        ref={navRef}
        aria-label={activeGroup.label}
        style={EDGE_SHADOW_STYLE}
        className="mx-auto flex w-full max-w-6xl items-center gap-1 overflow-x-auto px-4 py-2 md:px-8"
      >
        {activeGroup.links.map((link) => {
          const active = matchesPrefix(pathname, link.href, link.exact);
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex h-8 shrink-0 items-center rounded-full px-3 text-xs font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "bg-nav font-semibold text-nav-text"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

/** Bilah bawah (HP): pil gelap plum melayang berisi lima tujuan utama dengan aktif lime. */
export function BottomNav({ items, label }: { items: NavItem[]; label: string }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label={label}
      className="sticky bottom-3 z-20 mx-3 mb-3 flex h-16 items-center gap-1 rounded-full bg-nav p-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] shadow-card md:hidden"
    >
      {items.map((item) => {
        const Icon = ICONS[item.key];
        const active = isTopActive(item as TopNavItem, pathname);
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[0.75rem] leading-none font-semibold outline-none focus-visible:ring-2 focus-visible:ring-nav-label",
              active ? "bg-nav-active text-nav-active-foreground" : "text-nav-text",
            )}
          >
            <Icon aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.6} />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
