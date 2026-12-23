import { cn } from "@/lib/utils";

/**
 * Logo bunga melati 8-kelopak (D-042) yang memakai currentColor agar tajam
 * di latar cream, plum gelap, maupun foto hero tanpa hex literal.
 */
export function BrandMark({ size = 28, className }: { size?: number; className?: string }) {
  const petals = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      {petals.map((angle) => (
        <ellipse
          key={angle}
          cx="32"
          cy="15"
          rx="6.2"
          ry="11"
          transform={`rotate(${angle} 32 32)`}
          stroke="currentColor"
          strokeWidth="2.4"
        />
      ))}
      <circle cx="32" cy="32" r="5.5" stroke="currentColor" strokeWidth="2.4" />
    </svg>
  );
}
