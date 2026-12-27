"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, LogOut, Users } from "lucide-react";
import { SignOutForm } from "@/components/sign-out-form";

export type AccountMenuLink = { href: string; label: string };

function initialsFromName(name: string): string {
  const cleaned = name.replace(/&/g, " ").split(/\s+/).filter(Boolean).slice(0, 2);
  if (cleaned.length === 0) return "NR";
  return cleaned.map((part) => part[0]?.toUpperCase() ?? "").join("");
}

/**
 * Dropdown avatar pasangan di sudut kanan bilah atas untuk rute sekunder & keluar akun (D-042).
 */
export function AccountMenu({
  displayName,
  links,
  weddingsLabel,
  signOutLabel,
  menuLabel,
  signOutAction,
}: {
  displayName: string;
  links: AccountMenuLink[];
  weddingsLabel: string;
  signOutLabel: string;
  menuLabel: string;
  signOutAction: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    function onClickOutside(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onClickOutside);
    };
  }, [open]);

  const initials = initialsFromName(displayName);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-card pr-2.5 pl-1 text-foreground outline-none hover:border-input focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span
          aria-hidden="true"
          className="flex size-8 items-center justify-center rounded-full bg-nav font-heading text-sm text-nav-text"
        >
          {initials}
        </span>
        <span className="sr-only">{menuLabel}</span>
        <ChevronDown
          aria-hidden="true"
          className={`size-4 text-muted-foreground transition-transform duration-150 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-40 mt-2 w-60 overflow-hidden rounded-2xl border border-border bg-card p-1.5 shadow-card"
        >
          <p className="truncate px-3 py-2 font-heading text-lg leading-tight text-foreground">
            {displayName}
          </p>
          <div className="my-1 h-px bg-border" />
          <div className="flex flex-col">
            {links.map((link) => (
              <Link
                key={link.href}
                role="menuitem"
                href={link.href}
                onClick={() => setOpen(false)}
                className="flex min-h-10 items-center rounded-xl px-3 text-sm font-medium text-foreground hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
              >
                {link.label}
              </Link>
            ))}
          </div>
          <div className="my-1 h-px bg-border" />
          <Link
            role="menuitem"
            href="/app?daftar=1"
            onClick={() => setOpen(false)}
            className="flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium text-foreground hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
          >
            <Users aria-hidden="true" className="size-4 text-muted-foreground" strokeWidth={1.6} />
            {weddingsLabel}
          </Link>
          <SignOutForm action={signOutAction}>
            <button
              type="submit"
              role="menuitem"
              className="flex min-h-10 w-full items-center gap-2 rounded-xl px-3 text-left text-sm font-medium text-late hover:bg-late-wash focus-visible:bg-late-wash focus-visible:outline-none"
            >
              <LogOut aria-hidden="true" className="size-4" strokeWidth={1.6} />
              {signOutLabel}
            </button>
          </SignOutForm>
        </div>
      ) : null}
    </div>
  );
}
