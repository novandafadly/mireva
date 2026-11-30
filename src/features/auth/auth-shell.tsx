import type { ReactNode } from "react";
import { brand } from "@/config/brand";

/** Kerangka halaman auth: panel hijau pekat di atas, kartu form di bawahnya. Satu kolom di HP. */
export function AuthShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="bg-shell px-6 pt-10 pb-16 text-shell-foreground">
        <div className="mx-auto w-full max-w-sm">
          <p className="font-heading text-xl font-bold tracking-tight">{brand.name}</p>
          <div aria-hidden="true" className="mt-3 flex gap-1.5">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <span key={n} data-bucket={n} className="size-3 rounded-full bg-bucket" />
            ))}
          </div>
        </div>
      </header>
      <main className="mx-auto -mt-8 flex w-full max-w-sm flex-1 flex-col gap-6 px-4 pb-12">
        <div className="flex flex-col gap-6 rounded-xl border bg-card p-6 shadow-[0_8px_24px_-12px_oklch(0.3_0.05_160/0.25)]">
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  );
}
