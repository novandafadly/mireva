"use client";

import { useEffect, useRef, useState } from "react";
import { BotanicalFlourish } from "@/components/botanical-flourish";
import { allocateByBasisPoints, formatRupiah } from "@/lib/money";

type SplitMode = "even" | "three" | "couple";

const FIXED_COST = 95_000_000;
const CATERING_PER_GUEST = 225_000;
const SOUVENIR_PER_GUEST = 50_000;
const BUDGET_CAP = 185_000_000;
const WARN_BUFFER = 15_000_000;

function useTweenedNumber(target: number, durationMs = 200): number {
  const [displayed, setDisplayed] = useState(target);
  const currentRef = useRef(target);

  useEffect(() => {
    const startValue = currentRef.current;
    if (startValue === target) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const startTime = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      if (reduced) {
        currentRef.current = target;
        setDisplayed(target);
        return;
      }
      const elapsed = now - startTime;
      const t = Math.min(elapsed / durationMs, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startValue + (target - startValue) * eased);
      currentRef.current = next;
      setDisplayed(next);
      if (t < 1) {
        frame = window.requestAnimationFrame(tick);
      } else {
        currentRef.current = target;
        setDisplayed(target);
      }
    };

    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [target, durationMs]);

  return displayed;
}

export type SimulatorCopy = {
  eyebrow: string;
  title: string;
  lead: string;
  guestsLabel: string;
  guestsUnit: string;
  splitTitle: string;
  splits: Record<SplitMode, string>;
  splitDescriptions: Record<SplitMode, string>;
  partyLabels: {
    groom: string;
    bride: string;
    couple: string;
    shared: string;
  };
  note: string;
  totalLabel: string;
  capLabel: string;
  statusOk: string;
  statusWarn: string;
  statusOver: string;
  fixedTitle: string;
  fixedDesc: string;
  cateringTitle: string;
  cateringDesc: string;
  souvenirTitle: string;
  souvenirDesc: string;
  splitBreakdownLabel: string;
};

const fill = (template: string, vars: Record<string, string | number>) =>
  Object.entries(vars).reduce(
    (acc, [key, value]) => acc.replaceAll(`{${key}}`, String(value)),
    template,
  );

/**
 * Simulator interaktif keterhubungan tamu, katering, dan pembagian biaya.
 * Memakai helper integer Rupiah & basis poin asli agar perhitungan selaras dengan D-010.
 */
export function ConnectedSimulator({ copy }: { copy: SimulatorCopy }) {
  const [guests, setGuests] = useState(160);
  const [splitMode, setSplitMode] = useState<SplitMode>("even");

  const catering = guests * CATERING_PER_GUEST;
  const souvenir = guests * SOUVENIR_PER_GUEST;
  const total = FIXED_COST + catering + souvenir;
  const displayCatering = useTweenedNumber(catering);
  const displaySouvenir = useTweenedNumber(souvenir);
  const displayTotal = useTweenedNumber(total);
  const diff = BUDGET_CAP - total;
  const pct = Math.round((total / BUDGET_CAP) * 100);

  const statusTone = diff < 0 ? "late" : diff < WARN_BUFFER ? "warn" : "ok";
  const statusStyles = {
    ok: { bg: "var(--lp-ok-bg)", fg: "var(--lp-ok)", bar: "var(--lp-lime)" },
    warn: { bg: "var(--lp-warn-bg)", fg: "var(--lp-warn)", bar: "var(--lp-warn-bg)" },
    late: { bg: "var(--lp-late-bg)", fg: "var(--lp-late)", bar: "var(--lp-late-bg)" },
  }[statusTone];

  const statusText =
    diff < 0
      ? fill(copy.statusOver, { amount: formatRupiah(Math.abs(diff)) })
      : diff < WARN_BUFFER
        ? fill(copy.statusWarn, { amount: formatRupiah(diff) })
        : fill(copy.statusOk, { amount: formatRupiah(diff) });

  const shares = (() => {
    if (splitMode === "even") {
      const [groom, bride] = allocateByBasisPoints(total, [5_000, 5_000]);
      return [
        { label: fill(copy.partyLabels.groom, { pct: 50 }), amount: groom! },
        { label: fill(copy.partyLabels.bride, { pct: 50 }), amount: bride! },
      ];
    }
    if (splitMode === "three") {
      const [groom, bride, couple] = allocateByBasisPoints(total, [4_000, 4_000, 2_000]);
      return [
        { label: fill(copy.partyLabels.groom, { pct: 40 }), amount: groom! },
        { label: fill(copy.partyLabels.bride, { pct: 40 }), amount: bride! },
        { label: fill(copy.partyLabels.couple, { pct: 20 }), amount: couple! },
      ];
    }
    return [{ label: fill(copy.partyLabels.shared, { pct: 100 }), amount: total }];
  })();

  return (
    <section id="simulasi" aria-labelledby="simulasi-judul" className="py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-5 md:px-10">
        <div className="grid grid-cols-1 items-start gap-10 md:grid-cols-12 md:gap-12">
          <div className="lp-reveal-left md:col-span-5">
            <div className="font-mono text-xs" style={{ color: "var(--lp-accent-ink)" }}>
              {copy.eyebrow}
            </div>
            <h2
              id="simulasi-judul"
              className="lp-display mt-3 text-[2rem] leading-[1.12] font-normal text-balance md:text-[2.75rem]"
              style={{ color: "var(--lp-ink)" }}
            >
              {copy.title}
            </h2>
            <p
              className="mt-4 text-[0.9375rem] leading-relaxed text-pretty"
              style={{ color: "var(--lp-ink-2)" }}
            >
              {copy.lead}
            </p>

            <div className="lp-card mt-8 rounded-3xl p-6">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="guest-simulator-slider"
                  className="text-sm font-medium"
                  style={{ color: "var(--lp-ink)" }}
                >
                  {copy.guestsLabel}
                </label>
                <span
                  className="rounded-full px-3 py-1 font-mono text-sm font-semibold tabular-nums"
                  style={{
                    backgroundColor: "var(--lp-lime)",
                    color: "var(--lp-lime-ink)",
                  }}
                >
                  {fill(copy.guestsUnit, { count: guests })}
                </span>
              </div>
              <input
                id="guest-simulator-slider"
                type="range"
                min={100}
                max={350}
                step={10}
                value={guests}
                onChange={(event) => setGuests(Number(event.target.value))}
                className="lp-range mt-5 w-full"
              />
              <div
                className="mt-2 flex justify-between font-mono text-xs tabular-nums"
                style={{ color: "var(--lp-ink-muted)" }}
                aria-hidden="true"
              >
                <span>100</span>
                <span>200</span>
                <span>300</span>
                <span>350</span>
              </div>

              <div className="mt-6 border-t pt-5" style={{ borderColor: "var(--lp-line-soft)" }}>
                <div className="text-xs font-medium" style={{ color: "var(--lp-ink-2)" }}>
                  {copy.splitTitle}
                </div>
                <div
                  className="mt-2.5 grid grid-cols-3 gap-1 rounded-full p-1"
                  style={{ backgroundColor: "var(--lp-bg-alt)" }}
                  role="group"
                  aria-label={copy.splitTitle}
                >
                  {(["even", "three", "couple"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      className="lp-seg-btn min-h-9 rounded-full py-2 text-xs font-medium"
                      aria-pressed={splitMode === mode}
                      onClick={() => setSplitMode(mode)}
                    >
                      {copy.splits[mode]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <p className="mt-3 text-xs" style={{ color: "var(--lp-ink-muted)" }}>
              {copy.note}
            </p>
          </div>

          <div className="lp-reveal-right md:col-span-7">
            <div className="lp-panel overflow-hidden rounded-3xl">
              <div
                className="relative overflow-hidden px-5 py-6 md:px-7"
                style={{
                  backgroundColor: "var(--lp-dark-panel)",
                  color: "var(--lp-dark-ink)",
                }}
              >
                <BotanicalFlourish className="absolute -right-8 -bottom-10 w-48 opacity-80" />
                <div className="relative flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs" style={{ color: "var(--lp-dark-muted)" }}>
                      {copy.totalLabel}
                    </div>
                    <div
                      className="lp-display mt-1 text-[2.25rem] leading-none font-normal tabular-nums md:text-[2.6rem]"
                      style={{ color: "var(--lp-dark-ink)" }}
                    >
                      {formatRupiah(displayTotal)}
                    </div>
                  </div>
                  <span
                    className="rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap"
                    style={{ backgroundColor: statusStyles.bg, color: statusStyles.fg }}
                    aria-live="polite"
                  >
                    {statusText}
                  </span>
                </div>

                <div className="relative mt-5">
                  <div
                    className="flex justify-between text-xs"
                    style={{ color: "var(--lp-dark-muted)" }}
                  >
                    <span>{fill(copy.capLabel, { amount: formatRupiah(BUDGET_CAP) })}</span>
                    <span
                      className="font-mono tabular-nums"
                      style={{ color: "var(--lp-dark-ink)" }}
                    >
                      {pct}%
                    </span>
                  </div>
                  <div
                    className="mt-2 h-2.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: "var(--lp-dark-surface)" }}
                    aria-hidden="true"
                  >
                    <div
                      className="h-full origin-left rounded-full transition-[transform,background-color] duration-300"
                      style={{
                        transform: `scaleX(${Math.min(pct, 100) / 100})`,
                        backgroundColor: statusStyles.bar,
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="px-5 py-5 md:px-7">
                <div className="text-sm">
                  <div className="flex items-baseline justify-between gap-4 py-3">
                    <div>
                      <div className="font-medium" style={{ color: "var(--lp-ink)" }}>
                        {copy.fixedTitle}
                      </div>
                      <div className="text-xs" style={{ color: "var(--lp-ink-muted)" }}>
                        {copy.fixedDesc}
                      </div>
                    </div>
                    <span
                      className="shrink-0 font-mono tabular-nums"
                      style={{ color: "var(--lp-ink)" }}
                    >
                      {formatRupiah(FIXED_COST)}
                    </span>
                  </div>
                  <div
                    className="flex items-baseline justify-between gap-4 border-t py-3"
                    style={{ borderColor: "var(--lp-line-soft)" }}
                  >
                    <div>
                      <div className="font-medium" style={{ color: "var(--lp-ink)" }}>
                        {copy.cateringTitle}{" "}
                        <span
                          className="font-mono text-xs font-normal tabular-nums"
                          style={{ color: "var(--lp-ink-muted)" }}
                        >
                          ({guests} × {formatRupiah(CATERING_PER_GUEST)})
                        </span>
                      </div>
                      <div className="text-xs" style={{ color: "var(--lp-ink-muted)" }}>
                        {copy.cateringDesc}
                      </div>
                    </div>
                    <span
                      className="shrink-0 font-mono tabular-nums"
                      style={{ color: "var(--lp-accent-ink)" }}
                    >
                      {formatRupiah(displayCatering)}
                    </span>
                  </div>
                  <div
                    className="flex items-baseline justify-between gap-4 border-t py-3"
                    style={{ borderColor: "var(--lp-line-soft)" }}
                  >
                    <div>
                      <div className="font-medium" style={{ color: "var(--lp-ink)" }}>
                        {copy.souvenirTitle}{" "}
                        <span
                          className="font-mono text-xs font-normal tabular-nums"
                          style={{ color: "var(--lp-ink-muted)" }}
                        >
                          ({guests} × {formatRupiah(SOUVENIR_PER_GUEST)})
                        </span>
                      </div>
                      <div className="text-xs" style={{ color: "var(--lp-ink-muted)" }}>
                        {copy.souvenirDesc}
                      </div>
                    </div>
                    <span
                      className="shrink-0 font-mono tabular-nums"
                      style={{ color: "var(--lp-accent-ink)" }}
                    >
                      {formatRupiah(displaySouvenir)}
                    </span>
                  </div>
                </div>

                <div
                  className="mt-4 rounded-2xl border p-4"
                  style={{
                    borderColor: "var(--lp-line-soft)",
                    backgroundColor: "var(--lp-surface-raised)",
                  }}
                >
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 text-xs"
                    style={{ color: "var(--lp-ink-muted)" }}
                  >
                    <span>{copy.splitBreakdownLabel}</span>
                    <span>{copy.splitDescriptions[splitMode]}</span>
                  </div>
                  <div
                    className={
                      shares.length === 1
                        ? "mt-3 grid grid-cols-1 gap-3"
                        : shares.length === 2
                          ? "mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2"
                          : "mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3"
                    }
                  >
                    {shares.map((share) => (
                      <div
                        key={share.label}
                        className="rounded-2xl border px-3.5 py-3"
                        style={{
                          borderColor: "var(--lp-line-soft)",
                          backgroundColor: "var(--lp-surface)",
                        }}
                      >
                        <div className="text-xs" style={{ color: "var(--lp-ink-muted)" }}>
                          {share.label}
                        </div>
                        <div
                          className="mt-0.5 font-mono text-sm font-medium tabular-nums"
                          style={{ color: "var(--lp-ink)" }}
                        >
                          {formatRupiah(share.amount)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
