/**
 * Ornamen orisinal Senja Terakota: setengah cakram matahari dari busur konsentris,
 * garis cakrawala, dan ruas lintasan matahari. Semua inline SVG; warna lewat kelas CSS.
 */

const RINGS = [196, 160, 124, 88];

/** Matahari terbenam: busur konsentris dengan sisi datar di cakrawala. */
export function SunArcs({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 200"
      className={className}
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMidYMax meet"
    >
      {RINGS.map((r, i) => (
        <path
          key={r}
          className={`st-ring st-ring-${i + 1}`}
          d={`M${200 - r} 200 A${r} ${r} 0 0 1 ${200 + r} 200 Z`}
        />
      ))}
    </svg>
  );
}

/** Garis cakrawala dengan setengah matahari kecil di tengah. */
export function HorizonMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 24"
      className={className}
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    >
      <path d="M2 20 H38 M82 20 H118" />
      <path d="M44 20 A16 16 0 0 1 76 20 M51 20 A9 9 0 0 1 69 20" />
    </svg>
  );
}

/** Ruas lintasan matahari: kurva S yang bersambung dari satu acara ke acara berikutnya. */
export function PathSegment({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 100"
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
      focusable="false"
      fill="none"
    >
      <path
        d="M16 0 C16 25 3 25 3 50 S16 75 16 100"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeDasharray="1 5"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** Pengganti foto mempelai: bingkai lengkung berisi inisial dan matahari kecil. */
export function ArchInitial({ initial }: { initial: string }) {
  return (
    <div className="st-arch st-arch-empty" aria-hidden="true">
      <SunArcs className="st-arch-sun" />
      <span className="st-arch-initial">{initial}</span>
    </div>
  );
}
