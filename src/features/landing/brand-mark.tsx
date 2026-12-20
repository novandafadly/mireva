/**
 * Monogram geometris M yang selaras dengan `src/app/icon.svg`,
 * memakai token lokal editorial tanpa ikon hati dekoratif.
 */
export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="128" height="128" rx="28" fill="var(--lp-ink)" />
      <path
        d="M36 88V42L64 68L92 42V88"
        stroke="var(--lp-surface-raised)"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="64" cy="34" r="6" fill="var(--lp-accent)" />
    </svg>
  );
}
