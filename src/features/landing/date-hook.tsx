"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { computeDatePlan, type StageKey } from "./date-hook-logic";

export type DateHookCopy = {
  label: string;
  unknownToggle: string;
  badgeUnknown: string;
  badgeToday: string;
  badgePast: string;
  badgeDays: string;
  prioritiesLabel: string;
  ctaPrimary: string;
  ctaSecondary: string;
  stages: Record<StageKey, { heading: string; items: readonly string[] }>;
};

function localTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Kait interaktif tanggal pernikahan di seksi penutup.
 * `todayIso` dibaca saat interaksi klien agar prerender statis `/` tetap murni tanpa mismatch hidrasi.
 */
export function DateHook({ copy }: { copy: DateHookCopy }) {
  const inputId = useId();
  const [selection, setSelection] = useState({ date: "", today: "" });

  const dateValue = selection.date;
  const plan = computeDatePlan(dateValue, selection.today);
  const stage = copy.stages[plan.stageKey];
  const badge =
    plan.kind === "upcoming" && plan.daysLeft !== null
      ? copy.badgeDays.replaceAll("{days}", String(plan.daysLeft))
      : plan.kind === "today"
        ? copy.badgeToday
        : plan.kind === "past"
          ? copy.badgePast
          : copy.badgeUnknown;

  return (
    <div className="lp-panel mx-auto mt-10 max-w-2xl p-5 text-left md:p-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex-1">
          <label
            htmlFor={inputId}
            className="block text-xs font-medium"
            style={{ color: "var(--lp-ink-2)" }}
          >
            {copy.label}
          </label>
          <input
            id={inputId}
            type="date"
            value={dateValue}
            onChange={(event) => setSelection({ date: event.target.value, today: localTodayIso() })}
            className="mt-2 h-11 w-full rounded-[var(--lp-radius-btn)] border px-3 font-mono text-sm tabular-nums"
            style={{
              borderColor: "var(--lp-line)",
              backgroundColor: "var(--lp-surface-raised)",
              color: "var(--lp-ink)",
            }}
          />
        </div>
        <button
          type="button"
          onClick={() => setSelection({ date: "", today: "" })}
          aria-pressed={!dateValue}
          className="lp-seg-btn h-11 shrink-0 border px-4 text-xs font-medium whitespace-nowrap"
          style={{
            borderColor: !dateValue ? "var(--lp-ink)" : "var(--lp-line)",
            backgroundColor: !dateValue ? "var(--lp-surface)" : "transparent",
            color: !dateValue ? "var(--lp-ink)" : "var(--lp-ink-2)",
          }}
        >
          {copy.unknownToggle}
        </button>
      </div>

      <div
        key={plan.stageKey + (plan.daysLeft ?? "u")}
        className="lp-swap mt-5 rounded-xl border p-4"
        style={{
          borderColor: "var(--lp-line-soft)",
          backgroundColor: "var(--lp-surface-raised)",
        }}
        aria-live="polite"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-medium" style={{ color: "var(--lp-ink)" }}>
            {stage.heading}
          </span>
          <span
            className="rounded px-2 py-0.5 font-mono text-xs font-medium tabular-nums"
            style={{
              backgroundColor: "var(--lp-accent-soft)",
              color: "var(--lp-accent-ink)",
            }}
          >
            {badge}
          </span>
        </div>
        <div className="mt-1 text-xs" style={{ color: "var(--lp-ink-muted)" }}>
          {copy.prioritiesLabel}
        </div>
        <ol className="mt-3 space-y-2 text-sm" style={{ color: "var(--lp-ink-2)" }}>
          {stage.items.map((item, idx) => (
            <li key={item} className="flex items-baseline gap-2.5">
              <span
                className="font-mono text-xs tabular-nums"
                style={{ color: "var(--lp-accent-ink)" }}
              >
                0{idx + 1}
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Link
          href="/daftar?lanjut=%2Fapp%2Fbaru"
          className="lp-btn-primary inline-flex h-12 flex-1 items-center justify-center px-6 text-[0.9375rem] font-medium whitespace-nowrap sm:flex-none"
        >
          {copy.ctaPrimary}
        </Link>
        <Link
          href="/harga"
          className="lp-btn-secondary inline-flex h-12 items-center justify-center px-6 text-[0.9375rem] font-medium whitespace-nowrap"
        >
          {copy.ctaSecondary}
        </Link>
      </div>
    </div>
  );
}
