import { AlertCircle, CalendarClock, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { BotanicalFlourish } from "@/components/botanical-flourish";
import { BrandMark } from "@/features/landing/brand-mark";
import { brand } from "@/config/brand";
import { formatRupiah } from "@/lib/money";

const WORKSPACE_TOTAL = 240_000_000;
const WORKSPACE_COMMITTED = 220_500_000;
const WORKSPACE_PAID = 108_750_000;
const WORKSPACE_REMAINING = WORKSPACE_TOTAL - WORKSPACE_COMMITTED;
const WORKSPACE_OVERDUE = 12_500_000;
const RSVP_CONFIRMED = 184;
const RSVP_INVITED = 320;
const RSVP_PCT = Math.round((RSVP_CONFIRMED / RSVP_INVITED) * 100);
const RING_RADIUS = 24;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const RING_OFFSET = RING_CIRCUMFERENCE * (1 - RSVP_PCT / 100);

const CATEGORY_ROWS = [
  { key: "venue", committed: 118_000_000, budget: 130_000_000, paidPct: 46, plannedPct: 45 },
  { key: "decor", committed: 48_000_000, budget: 55_000_000, paidPct: 38, plannedPct: 49 },
  { key: "attire", committed: 32_000_000, budget: 36_000_000, paidPct: 42, plannedPct: 47 },
] as const;

const NAV_TAB_KEYS = ["home", "agenda", "budget", "vendor", "guest"] as const;

/** Contoh ruang kerja D-042 di bawah hero. Data ilustrasi disamakan dengan kartu Nadia & Raka (H-84). */
export async function WorkspacePreview() {
  const t = await getTranslations("home.workspace");

  return (
    <div className="lp-workspace-depth relative mt-10 md:mt-14">
      <div className="lp-panel overflow-hidden rounded-b-none border-b-0">
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3.5 md:px-6"
          style={{
            borderColor: "var(--lp-line-soft)",
            backgroundColor: "var(--lp-surface-raised)",
          }}
        >
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex items-center gap-2" style={{ color: "var(--lp-ink)" }}>
              <BrandMark size={20} />
              <span className="lp-display text-lg leading-none">{brand.name}</span>
            </div>
            <div
              className="hidden items-center gap-1 rounded-full p-1 lg:flex"
              style={{ backgroundColor: "var(--lp-bg-alt)" }}
              aria-hidden="true"
            >
              {NAV_TAB_KEYS.map((key, index) => (
                <span
                  key={key}
                  className="rounded-full px-3 py-1 text-xs font-medium"
                  style={
                    index === 0
                      ? { backgroundColor: "var(--lp-lime)", color: "var(--lp-lime-ink)" }
                      : { color: "var(--lp-ink-2)" }
                  }
                >
                  {t(`navTabs.${key}`)}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className="rounded-full px-2.5 py-1 font-mono text-xs font-semibold tabular-nums"
              style={{
                backgroundColor: "var(--lp-lime)",
                color: "var(--lp-lime-ink)",
              }}
            >
              {t("daysBadge")}
            </span>
            <span className="hidden text-xs sm:inline" style={{ color: "var(--lp-ink-muted)" }}>
              {t("sampleNote")}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 p-4 md:p-6 lg:grid-cols-[1.35fr_1fr] lg:gap-6">
          <div className="flex flex-col gap-5">
            <div
              className="flex flex-wrap items-baseline justify-between gap-2 border-b pb-4"
              style={{ borderColor: "var(--lp-line-soft)" }}
            >
              <div>
                <h3
                  className="lp-display text-2xl leading-tight"
                  style={{ color: "var(--lp-ink)" }}
                >
                  {t("couple")}
                </h3>
                <p className="mt-0.5 text-xs" style={{ color: "var(--lp-ink-muted)" }}>
                  {t("meta")} · {t("threeParties")}
                </p>
              </div>
              <span
                className="rounded-full px-2.5 py-1 text-xs font-medium"
                style={{
                  backgroundColor: "var(--lp-ok-bg)",
                  color: "var(--lp-ok)",
                }}
              >
                {t("paidNote", { amount: formatRupiah(WORKSPACE_PAID) })}
              </span>
            </div>

            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div
                className="rounded-2xl border p-4"
                style={{
                  borderColor: "var(--lp-line-soft)",
                  backgroundColor: "var(--lp-surface-raised)",
                }}
              >
                <dt className="text-xs" style={{ color: "var(--lp-ink-muted)" }}>
                  {t("totalBudget")}
                </dt>
                <dd
                  className="mt-1.5 font-mono text-base font-medium tabular-nums sm:text-[1.05rem]"
                  style={{ color: "var(--lp-ink)" }}
                >
                  {formatRupiah(WORKSPACE_TOTAL)}
                </dd>
                <dd className="mt-1 text-xs" style={{ color: "var(--lp-ink-muted)" }}>
                  {t("threeParties")}
                </dd>
              </div>
              <div
                className="rounded-2xl border p-4"
                style={{
                  borderColor: "var(--lp-line-soft)",
                  backgroundColor: "var(--lp-surface-raised)",
                }}
              >
                <dt className="text-xs" style={{ color: "var(--lp-ink-muted)" }}>
                  {t("committed")}
                </dt>
                <dd
                  className="mt-1.5 font-mono text-base font-medium tabular-nums sm:text-[1.05rem]"
                  style={{ color: "var(--lp-ink)" }}
                >
                  {formatRupiah(WORKSPACE_COMMITTED)}
                </dd>
                <dd className="mt-1 text-xs" style={{ color: "var(--lp-komitmen)" }}>
                  {t("legendPlanned")}
                </dd>
              </div>
              <div
                className="rounded-2xl border p-4"
                style={{
                  borderColor: "var(--lp-line-soft)",
                  backgroundColor: "var(--lp-surface-raised)",
                }}
              >
                <dt className="text-xs" style={{ color: "var(--lp-ink-muted)" }}>
                  {t("remaining")}
                </dt>
                <dd
                  className="mt-1.5 font-mono text-base font-medium tabular-nums sm:text-[1.05rem]"
                  style={{ color: "var(--lp-ok)" }}
                >
                  {formatRupiah(WORKSPACE_REMAINING)}
                </dd>
                <dd className="mt-1 text-xs" style={{ color: "var(--lp-ink-muted)" }}>
                  {t("remainingNote")}
                </dd>
              </div>
            </dl>

            <div
              className="rounded-2xl border p-4 md:p-5"
              style={{
                borderColor: "var(--lp-line-soft)",
                backgroundColor: "var(--lp-surface)",
              }}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-sm font-medium" style={{ color: "var(--lp-ink)" }}>
                  {t("absorptionTitle")}
                </h4>
                <span className="font-mono text-xs" style={{ color: "var(--lp-ink-muted)" }}>
                  {t("absorptionLegend")}
                </span>
              </div>

              <div className="mt-4 space-y-3.5 text-xs">
                {CATEGORY_ROWS.map((row) => (
                  <div key={row.key}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-2">
                      <span className="font-medium" style={{ color: "var(--lp-ink)" }}>
                        {t(`rows.${row.key}`)}
                      </span>
                      <span className="font-mono tabular-nums" style={{ color: "var(--lp-ink-2)" }}>
                        {formatRupiah(row.committed)} / {formatRupiah(row.budget)}
                      </span>
                    </div>
                    <div
                      className="lp-bar-draw flex h-2.5 w-full overflow-hidden rounded-full"
                      style={{ backgroundColor: "var(--lp-bg-alt)" }}
                      aria-hidden="true"
                    >
                      <div
                        className="h-full"
                        style={{ width: `${row.paidPct}%`, backgroundColor: "var(--lp-ink)" }}
                      />
                      <div
                        className="h-full"
                        style={{
                          width: `${row.plannedPct}%`,
                          backgroundColor: "var(--lp-komitmen)",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div
                className="mt-4 flex flex-wrap items-center gap-4 text-xs"
                style={{ color: "var(--lp-ink-muted)" }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: "var(--lp-ink)" }}
                  />
                  {t("legendPaid")}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: "var(--lp-komitmen)" }}
                  />
                  {t("legendPlanned")}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: "var(--lp-bg-alt)" }}
                  />
                  {t("legendUnused")}
                </span>
              </div>
            </div>

            <div
              className="rounded-2xl border p-4 md:p-5"
              style={{
                borderColor: "var(--lp-line-soft)",
                backgroundColor: "var(--lp-surface-raised)",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-medium" style={{ color: "var(--lp-ink)" }}>
                  {t("focusTitle")}
                </h4>
                <span
                  className="rounded-full px-2.5 py-0.5 font-mono text-xs tabular-nums"
                  style={{
                    backgroundColor: "var(--lp-bg-alt)",
                    color: "var(--lp-ink-2)",
                  }}
                >
                  {t("focusCount")}
                </span>
              </div>
              <ul className="mt-3 text-xs">
                <li className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="flex size-8 shrink-0 items-center justify-center rounded-full"
                      style={{ backgroundColor: "var(--lp-late-bg)", color: "var(--lp-late)" }}
                      aria-hidden="true"
                    >
                      <AlertCircle className="size-4" strokeWidth={1.8} />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-medium" style={{ color: "var(--lp-ink)" }}>
                        {t("focusItems.aTitle")}
                      </div>
                      <div
                        className="mt-0.5 font-mono tabular-nums"
                        style={{ color: "var(--lp-ink-muted)" }}
                      >
                        {formatRupiah(WORKSPACE_OVERDUE)}
                      </div>
                    </div>
                  </div>
                  <span
                    className="shrink-0 rounded-full px-2.5 py-1 font-medium whitespace-nowrap"
                    style={{ backgroundColor: "var(--lp-late-bg)", color: "var(--lp-late)" }}
                  >
                    {t("focusItems.aStatus")}
                  </span>
                </li>
                <li
                  className="flex items-center justify-between gap-3 border-t py-2.5"
                  style={{ borderColor: "var(--lp-line-soft)" }}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="flex size-8 shrink-0 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: "var(--lp-komitmen-bg)",
                        color: "var(--lp-komitmen)",
                      }}
                      aria-hidden="true"
                    >
                      <CalendarClock className="size-4" strokeWidth={1.8} />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-medium" style={{ color: "var(--lp-ink)" }}>
                        {t("focusItems.bTitle")}
                      </div>
                      <div className="mt-0.5" style={{ color: "var(--lp-ink-muted)" }}>
                        {t("focusItems.bMeta")}
                      </div>
                    </div>
                  </div>
                  <span
                    className="shrink-0 rounded-full px-2.5 py-1 font-mono font-medium tabular-nums"
                    style={{ backgroundColor: "var(--lp-bg-alt)", color: "var(--lp-ink-2)" }}
                  >
                    H-88
                  </span>
                </li>
                <li
                  className="flex items-center justify-between gap-3 border-t py-2.5"
                  style={{ borderColor: "var(--lp-line-soft)" }}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="flex size-8 shrink-0 items-center justify-center rounded-full"
                      style={{ backgroundColor: "var(--lp-ok-bg)", color: "var(--lp-ok)" }}
                      aria-hidden="true"
                    >
                      <Users className="size-4" strokeWidth={1.8} />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-medium" style={{ color: "var(--lp-ink)" }}>
                        {t("focusItems.cTitle")}
                      </div>
                      <div className="mt-0.5" style={{ color: "var(--lp-ink-muted)" }}>
                        {t("focusItems.cMeta")}
                      </div>
                    </div>
                  </div>
                  <span
                    className="shrink-0 rounded-full px-2.5 py-1 font-mono font-medium tabular-nums"
                    style={{ backgroundColor: "var(--lp-bg-alt)", color: "var(--lp-ink-2)" }}
                  >
                    H-85
                  </span>
                </li>
              </ul>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div
              className="relative flex flex-1 flex-col justify-between overflow-hidden rounded-3xl p-5 md:p-6"
              style={{
                backgroundColor: "var(--lp-dark-panel)",
                color: "var(--lp-dark-ink)",
              }}
            >
              <BotanicalFlourish className="absolute -right-5 -bottom-6 w-44 opacity-90" />
              <div className="relative">
                <div className="font-mono text-xs" style={{ color: "var(--lp-dark-muted)" }}>
                  {t("upcomingLabel")}
                </div>
                <div
                  className="lp-display mt-3 text-[2.35rem] leading-none font-normal tabular-nums"
                  style={{ color: "var(--lp-dark-ink)" }}
                >
                  {formatRupiah(WORKSPACE_OVERDUE)}
                </div>
                <p className="mt-2.5 text-sm font-medium" style={{ color: "var(--lp-dark-ink)" }}>
                  {t("upcomingVendor")}
                </p>
              </div>
              <div className="relative mt-6 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-medium" style={{ color: "var(--lp-lime)" }}>
                  {t("upcomingDue")}
                </span>
                <span
                  className="rounded-full px-2.5 py-0.5 font-mono text-xs font-medium"
                  style={{
                    backgroundColor: "var(--lp-dark-surface)",
                    color: "var(--lp-dark-ink)",
                  }}
                >
                  {t("daysBadge")}
                </span>
              </div>
            </div>

            <div
              className="flex items-center justify-between gap-4 rounded-3xl p-5 md:p-6"
              style={{
                backgroundColor: "var(--lp-lime)",
                color: "var(--lp-lime-ink)",
              }}
            >
              <div className="min-w-0">
                <div className="font-mono text-xs font-medium">{t("rsvpLabel")}</div>
                <div className="lp-display mt-2 text-[2.35rem] leading-none font-normal tabular-nums">
                  {RSVP_CONFIRMED}{" "}
                  <span className="font-sans text-base font-medium opacity-75">
                    / {RSVP_INVITED}
                  </span>
                </div>
                <p className="mt-2 text-xs font-medium opacity-85">{t("rsvpNote")}</p>
              </div>
              <div className="relative flex size-18 shrink-0 items-center justify-center">
                <svg
                  width="68"
                  height="68"
                  viewBox="0 0 64 64"
                  className="-rotate-90"
                  aria-hidden="true"
                >
                  <circle
                    cx="32"
                    cy="32"
                    r={RING_RADIUS}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="6"
                    opacity="0.2"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r={RING_RADIUS}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={RING_CIRCUMFERENCE}
                    strokeDashoffset={RING_OFFSET}
                  />
                </svg>
                <span className="absolute font-mono text-xs font-semibold tabular-nums">
                  {RSVP_PCT}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
