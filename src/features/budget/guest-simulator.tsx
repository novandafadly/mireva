"use client";

import { useEffect, useState } from "react";
import { Users, X } from "lucide-react";
import { formatRupiah } from "@/lib/money";

export type SimBudgetItem = {
  id: string;
  pricingMode: "fixed" | "per_pax";
  unitPrice: number | null;
  estimate: number;
};

/**
 * Dialog simulasi jumlah tamu di sisi klien (tanpa mutasi DB) untuk melihat
 * dampak perubahan tamu terhadap proyeksi anggaran dan pagu (D-042).
 */
export function GuestSimulator({
  items,
  initialGuests,
  totalBudget,
}: {
  items: SimBudgetItem[];
  initialGuests: number;
  totalBudget: number;
}) {
  const safeBase = Math.min(1000, Math.max(100, initialGuests || 200));
  const [open, setOpen] = useState(false);
  const [guests, setGuests] = useState(safeBase);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const hasPerPax = items.some(
    (item) => item.pricingMode === "per_pax" && (item.unitPrice ?? 0) > 0,
  );
  const projected = hasPerPax
    ? items.reduce((acc, item) => {
        if (item.pricingMode === "per_pax" && (item.unitPrice ?? 0) > 0) {
          return acc + (item.unitPrice ?? 0) * guests;
        }
        return acc + item.estimate;
      }, 0)
    : Math.round(
        items.reduce((acc, item) => acc + item.estimate, 0) * (guests / Math.max(safeBase, 1)),
      );
  const diff = totalBudget > 0 ? totalBudget - projected : null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setGuests(safeBase);
          setOpen(true);
        }}
        className="inline-flex h-11 items-center gap-2 rounded-full border border-input bg-card px-4 text-sm font-semibold text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Users aria-hidden="true" className="size-4" strokeWidth={1.6} />
        Simulasi tamu
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Simulasi dampak jumlah tamu"
          className="fixed inset-0 z-50 flex items-center justify-center bg-nav/60 px-4 backdrop-blur-xs"
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-border bg-card p-6 shadow-card">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-heading text-3xl leading-tight font-normal">Simulasi tamu</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Geser perkiraan tamu untuk melihat proyeksi biaya kamu. Tidak mengubah data
                  tersimpan.
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup simulasi"
                onClick={() => setOpen(false)}
                className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </div>

            <div className="mt-6 flex flex-col gap-3">
              <div className="flex items-baseline justify-between">
                <label htmlFor="guest-sim-slider" className="text-sm font-medium">
                  Perkiraan jumlah tamu
                </label>
                <span className="font-mono text-xl font-bold tabular-nums">{guests} orang</span>
              </div>
              <input
                id="guest-sim-slider"
                type="range"
                min={100}
                max={1000}
                step={10}
                value={guests}
                onChange={(event) => setGuests(Number(event.target.value))}
                className="w-full accent-primary"
              />
              <div className="flex justify-between font-mono text-xs text-muted-foreground">
                <span>100</span>
                <span>Basis: {safeBase}</span>
                <span>1.000</span>
              </div>
            </div>

            <dl className="mt-6 flex flex-col gap-2 rounded-2xl bg-muted p-4 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Proyeksi biaya</dt>
                <dd className="font-bold tabular-nums">{formatRupiah(projected)}</dd>
              </div>
              {diff !== null ? (
                <div className="flex items-center justify-between gap-3 border-t border-border pt-2">
                  <dt className="text-muted-foreground">
                    {diff >= 0 ? "Sisa aman dari pagu" : "Melewati pagu"}
                  </dt>
                  <dd className={`font-bold tabular-nums ${diff >= 0 ? "text-ok" : "text-late"}`}>
                    {diff >= 0 ? formatRupiah(diff) : `-${formatRupiah(Math.abs(diff))}`}
                  </dd>
                </div>
              ) : null}
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">
              {hasPerPax
                ? "Pos per-pax dihitung ulang otomatis; pos tetap dianggap tidak berubah."
                : "Belum ada pos per-pax, sehingga proyeksi diskalakan proporsional dari total estimasi."}
            </p>
          </div>
        </div>
      ) : null}
    </>
  );
}
