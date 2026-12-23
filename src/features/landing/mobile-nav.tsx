"use client";

import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useEffect, useId, useState } from "react";

export type MobileNavItem = {
  href: string;
  label: string;
  isRoute?: boolean;
};

/**
 * Menu navigasi ringkas untuk layar kecil (< md), menjaga akses cepat ke Harga dan Masuk.
 */
export function MobileNav({
  items,
  signInLabel,
  signUpLabel,
  openLabel,
  closeLabel,
  navLabel,
}: {
  items: readonly MobileNavItem[];
  signInLabel: string;
  signUpLabel: string;
  openLabel: string;
  closeLabel: string;
  navLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? closeLabel : openLabel}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex size-10 items-center justify-center rounded-full border transition-colors"
        style={{
          borderColor: "var(--lp-line)",
          backgroundColor: open ? "var(--lp-surface)" : "transparent",
          color: "var(--lp-ink)",
        }}
      >
        {open ? (
          <X className="size-5" strokeWidth={1.6} aria-hidden="true" />
        ) : (
          <Menu className="size-5" strokeWidth={1.6} aria-hidden="true" />
        )}
      </button>

      {open ? (
        <div
          id={panelId}
          className="lp-swap absolute inset-x-0 top-16 z-40 border-b px-5 pt-3 pb-5"
          style={{
            borderColor: "var(--lp-line)",
            backgroundColor: "var(--lp-surface-raised)",
            boxShadow: "var(--lp-shadow-frame)",
          }}
        >
          <nav aria-label={navLabel} className="flex flex-col">
            {items.map((item) =>
              item.isRoute ? (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-11 items-center border-b text-sm font-medium transition-opacity hover:opacity-70"
                  style={{ borderColor: "var(--lp-line-soft)", color: "var(--lp-ink)" }}
                >
                  {item.label}
                </Link>
              ) : (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-11 items-center border-b text-sm font-medium transition-opacity hover:opacity-70"
                  style={{ borderColor: "var(--lp-line-soft)", color: "var(--lp-ink)" }}
                >
                  {item.label}
                </a>
              ),
            )}
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <Link
                href="/masuk"
                onClick={() => setOpen(false)}
                className="lp-btn-secondary inline-flex h-11 items-center justify-center text-sm font-medium"
              >
                {signInLabel}
              </Link>
              <Link
                href="/daftar"
                onClick={() => setOpen(false)}
                className="lp-btn-lime inline-flex h-11 items-center justify-center text-sm font-semibold"
              >
                {signUpLabel}
              </Link>
            </div>
          </nav>
        </div>
      ) : null}
    </div>
  );
}
