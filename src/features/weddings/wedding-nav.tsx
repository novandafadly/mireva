"use client";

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

/** Anggaran & Pengaturan aktif hanya di halamannya sendiri (sub-rute punya item sendiri). */
export function isActive(item: NavItem, pathname: string) {
  if (item.key === "budget" || item.key === "settings") {
    return pathname.replace(/\/$/, "") === item.href;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/** Sidebar hijau (laptop). Grup: Rencana, Uang, Hari H, lalu Pengaturan di bawah. */
export function SidebarNav({
  items,
  label,
  footer,
}: {
  items: NavItem[];
  label: string;
  footer: React.ReactNode;
}) {
  const pathname = usePathname();
  const groups: { name?: string; items: NavItem[] }[] = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (last && last.name === item.group) last.items.push(item);
    else groups.push({ name: item.group, items: [item] });
  }
  return (
    <nav aria-label={label} className="flex min-h-0 flex-1 flex-col">
      <ul className="flex flex-col">
        {groups.map((group, index) => (
          <li key={group.name ?? index}>
            {group.name ? (
              <p className="px-3 pt-3 pb-1 text-sm font-semibold text-nav-label">{group.name}</p>
            ) : null}
            <ul className="flex flex-col">
              {group.items.map((item) => {
                const Icon = ICONS[item.key];
                const active = isActive(item, pathname);
                return (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex h-10 items-center gap-3 rounded-lg px-3 outline-none focus-visible:ring-2 focus-visible:ring-nav-label",
                        active
                          ? "bg-nav-active font-semibold text-white"
                          : "font-medium text-nav-text hover:bg-nav-active/60",
                      )}
                    >
                      <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.5} />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
      <div className="mt-auto flex flex-col pt-6">{footer}</div>
    </nav>
  );
}

/** Bilah bawah (HP): pil gelap melayang berisi lima tujuan utama. */
export function BottomNav({ items, label }: { items: NavItem[]; label: string }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label={label}
      className="sticky bottom-3 z-10 mx-3 mb-3 flex h-16 items-center gap-1 rounded-full bg-nav p-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] shadow-card md:hidden"
    >
      {items.map((item) => {
        const Icon = ICONS[item.key];
        const active = isActive(item, pathname);
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-xs outline-none focus-visible:ring-2 focus-visible:ring-nav-label",
              active ? "bg-primary font-bold text-primary-foreground" : "font-medium text-nav-text",
            )}
          >
            <Icon aria-hidden="true" className="size-5" strokeWidth={1.75} />
            <span className="max-w-full truncate px-1">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
