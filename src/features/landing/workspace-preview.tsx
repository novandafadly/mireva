import { getTranslations } from "next-intl/server";
import { formatRupiah } from "@/lib/money";

const WORKSPACE_TOTAL = 185_000_000;
const WORKSPACE_COMMITTED = 121_400_000;
const WORKSPACE_PAID = 46_250_000;
const WORKSPACE_REMAINING = WORKSPACE_TOTAL - WORKSPACE_COMMITTED;
const WORKSPACE_OVERDUE = 12_500_000;

const CATEGORY_ROWS = [
  { key: "venue", committed: 77_000_000, budget: 95_000_000, paidPct: 34, plannedPct: 47 },
  { key: "decor", committed: 16_000_000, budget: 28_000_000, paidPct: 28, plannedPct: 29 },
  { key: "attire", committed: 17_500_000, budget: 24_000_000, paidPct: 22, plannedPct: 51 },
] as const;

/** Jendela contoh ruang kerja yang naik dari tepi bawah hero. Data ilustrasi tetap, bukan data pengguna. */
export async function WorkspacePreview() {
  const t = await getTranslations("home.workspace");
  return (
    <div
      className="lp-enter relative mt-12 md:mt-16"
      style={{ "--d": "180ms" } as React.CSSProperties}
    >
      <div className="lp-panel overflow-hidden rounded-b-none border-b-0">
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 md:px-6"
          style={{
            borderColor: "var(--lp-line-soft)",
            backgroundColor: "var(--lp-surface-raised)",
          }}
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span
                className="size-2.5 rounded-full"
                style={{ backgroundColor: "var(--lp-line)" }}
              />
              <span
                className="size-2.5 rounded-full"
                style={{ backgroundColor: "var(--lp-line)" }}
              />
              <span
                className="size-2.5 rounded-full"
                style={{ backgroundColor: "var(--lp-line)" }}
              />
            </div>
            <span className="h-4 w-px" style={{ backgroundColor: "var(--lp-line)" }} />
            <span
              className="truncate text-xs font-medium md:text-[0.8125rem]"
              style={{ color: "var(--lp-ink)" }}
            >
              {t("couple")}
            </span>
            <span className="hidden text-xs sm:inline" style={{ color: "var(--lp-ink-muted)" }}>
              · {t("meta")}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span
              className="rounded px-2 py-0.5 font-mono text-xs font-medium tabular-nums"
              style={{
                backgroundColor: "var(--lp-accent-soft)",
                color: "var(--lp-accent-ink)",
              }}
            >
              {t("daysBadge")}
            </span>
            <span className="hidden text-xs sm:inline" style={{ color: "var(--lp-ink-muted)" }}>
              {t("sampleNote")}
            </span>
          </div>
        </div>

        <div
          className="grid grid-cols-2 border-b md:grid-cols-4"
          style={{ borderColor: "var(--lp-line-soft)" }}
        >
          <div
            className="border-r border-b px-4 py-4 md:border-b-0 md:px-6 md:py-5"
            style={{ borderColor: "var(--lp-line-soft)" }}
          >
            <div className="text-xs" style={{ color: "var(--lp-ink-muted)" }}>
              {t("totalBudget")}
            </div>
            <div
              className="mt-1.5 font-mono text-base font-medium tabular-nums sm:text-lg md:text-[1.25rem]"
              style={{ color: "var(--lp-ink)" }}
            >
              {formatRupiah(WORKSPACE_TOTAL)}
            </div>
            <div className="mt-1 text-xs" style={{ color: "var(--lp-ink-muted)" }}>
              {t("threeParties")}
            </div>
          </div>
          <div
            className="border-b px-4 py-4 md:border-r md:border-b-0 md:px-6 md:py-5"
            style={{ borderColor: "var(--lp-line-soft)" }}
          >
            <div className="text-xs" style={{ color: "var(--lp-ink-muted)" }}>
              {t("committed")}
            </div>
            <div
              className="mt-1.5 font-mono text-base font-medium tabular-nums sm:text-lg md:text-[1.25rem]"
              style={{ color: "var(--lp-ink)" }}
            >
              {formatRupiah(WORKSPACE_COMMITTED)}
            </div>
            <div className="mt-1 text-xs" style={{ color: "var(--lp-ok)" }}>
              {t("paidNote", { amount: formatRupiah(WORKSPACE_PAID) })}
            </div>
          </div>
          <div
            className="border-r px-4 py-4 md:px-6 md:py-5"
            style={{ borderColor: "var(--lp-line-soft)" }}
          >
            <div className="text-xs" style={{ color: "var(--lp-ink-muted)" }}>
              {t("remaining")}
            </div>
            <div
              className="mt-1.5 font-mono text-base font-medium tabular-nums sm:text-lg md:text-[1.25rem]"
              style={{ color: "var(--lp-accent-ink)" }}
            >
              {formatRupiah(WORKSPACE_REMAINING)}
            </div>
            <div className="mt-1 text-xs" style={{ color: "var(--lp-ink-muted)" }}>
              {t("remainingNote")}
            </div>
          </div>
          <div className="px-4 py-4 md:px-6 md:py-5">
            <div className="text-xs" style={{ color: "var(--lp-ink-muted)" }}>
              {t("rsvpLabel")}
            </div>
            <div
              className="mt-1.5 font-mono text-base font-medium tabular-nums sm:text-lg md:text-[1.25rem]"
              style={{ color: "var(--lp-ink)" }}
            >
              131{" "}
              <span className="text-sm font-normal" style={{ color: "var(--lp-ink-muted)" }}>
                / 230
              </span>
            </div>
            <div className="mt-1 text-xs" style={{ color: "var(--lp-ink-muted)" }}>
              {t("rsvpNote")}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12">
          <div
            className="border-b p-4 md:col-span-7 md:border-r md:border-b-0 md:p-6"
            style={{ borderColor: "var(--lp-line-soft)" }}
          >
            <div className="flex items-baseline justify-between gap-4">
              <h3 className="text-sm font-medium" style={{ color: "var(--lp-ink)" }}>
                {t("absorptionTitle")}
              </h3>
              <span className="font-mono text-xs" style={{ color: "var(--lp-ink-muted)" }}>
                {t("absorptionLegend")}
              </span>
            </div>

            <div className="mt-4 space-y-3.5 text-xs">
              {CATEGORY_ROWS.map((row) => (
                <div key={row.key}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-2">
                    <span style={{ color: "var(--lp-ink)" }}>{t(`rows.${row.key}`)}</span>
                    <span className="font-mono tabular-nums" style={{ color: "var(--lp-ink-2)" }}>
                      {formatRupiah(row.committed)} / {formatRupiah(row.budget)}
                    </span>
                  </div>
                  <div
                    className="flex h-2 w-full overflow-hidden rounded-xs"
                    style={{ backgroundColor: "var(--lp-bg-alt)" }}
                    aria-hidden="true"
                  >
                    <div
                      className="h-full"
                      style={{ width: `${row.paidPct}%`, backgroundColor: "var(--lp-ink)" }}
                    />
                    <div
                      className="h-full"
                      style={{ width: `${row.plannedPct}%`, backgroundColor: "var(--lp-accent)" }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div
              className="mt-5 flex flex-wrap items-center gap-4 text-xs"
              style={{ color: "var(--lp-ink-muted)" }}
            >
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-xs" style={{ backgroundColor: "var(--lp-ink)" }} />
                {t("legendPaid")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="size-2 rounded-xs"
                  style={{ backgroundColor: "var(--lp-accent)" }}
                />
                {t("legendPlanned")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="size-2 rounded-xs"
                  style={{ backgroundColor: "var(--lp-bg-alt)" }}
                />
                {t("legendUnused")}
              </span>
            </div>
          </div>

          <div
            className="p-4 md:col-span-5 md:p-6"
            style={{ backgroundColor: "var(--lp-surface-raised)" }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium" style={{ color: "var(--lp-ink)" }}>
                {t("focusTitle")}
              </h3>
              <span className="font-mono text-xs" style={{ color: "var(--lp-ink-muted)" }}>
                {t("focusCount")}
              </span>
            </div>
            <ul className="mt-3 text-xs">
              <li className="flex items-center justify-between gap-3 py-3">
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
                <span
                  className="shrink-0 rounded px-2 py-0.5 font-medium whitespace-nowrap"
                  style={{ backgroundColor: "var(--lp-late-bg)", color: "var(--lp-late)" }}
                >
                  {t("focusItems.aStatus")}
                </span>
              </li>
              <li
                className="flex items-center justify-between gap-3 border-t py-3"
                style={{ borderColor: "var(--lp-line-soft)" }}
              >
                <div className="min-w-0">
                  <div className="truncate font-medium" style={{ color: "var(--lp-ink)" }}>
                    {t("focusItems.bTitle")}
                  </div>
                  <div className="mt-0.5" style={{ color: "var(--lp-ink-muted)" }}>
                    {t("focusItems.bMeta")}
                  </div>
                </div>
                <span
                  className="shrink-0 font-mono tabular-nums"
                  style={{ color: "var(--lp-ink-muted)" }}
                >
                  H-88
                </span>
              </li>
              <li
                className="flex items-center justify-between gap-3 border-t py-3"
                style={{ borderColor: "var(--lp-line-soft)" }}
              >
                <div className="min-w-0">
                  <div className="truncate font-medium" style={{ color: "var(--lp-ink)" }}>
                    {t("focusItems.cTitle")}
                  </div>
                  <div className="mt-0.5" style={{ color: "var(--lp-ink-muted)" }}>
                    {t("focusItems.cMeta")}
                  </div>
                </div>
                <span
                  className="shrink-0 font-mono tabular-nums"
                  style={{ color: "var(--lp-ink-muted)" }}
                >
                  H-85
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
