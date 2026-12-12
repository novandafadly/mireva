/**
 * Ornamen daun orisinal (digambar manual sebagai path SVG, tanpa aset eksternal).
 * Satu motif yang diulang: ranting dengan daun berselang-seling.
 */

type Leaf = { t: number; side: 1 | -1; size: number };

const LEAVES: Leaf[] = [
  { t: 0.12, side: 1, size: 0.9 },
  { t: 0.22, side: -1, size: 1 },
  { t: 0.34, side: 1, size: 1.15 },
  { t: 0.46, side: -1, size: 1.2 },
  { t: 0.58, side: 1, size: 1.2 },
  { t: 0.7, side: -1, size: 1.1 },
  { t: 0.82, side: 1, size: 0.95 },
  { t: 0.92, side: -1, size: 0.8 },
];

/** Titik pada kurva kuadratik batang: M0,0 Q cx,cy ex,ey. */
function stemPoint(t: number, cx: number, cy: number, ex: number, ey: number) {
  const u = 1 - t;
  return {
    x: 2 * u * t * cx + t * t * ex,
    y: 2 * u * t * cy + t * t * ey,
    angle:
      (Math.atan2(2 * u * cy + 2 * t * (ey - cy), 2 * u * cx + 2 * t * (ex - cx)) * 180) / Math.PI,
  };
}

const LEAF_PATH = "M0 0 C 5 -9, 17 -10, 26 0 C 17 10, 5 9, 0 0 Z";
const LEAF_VEIN = "M2 0 L 20 0";

/**
 * Ranting daun. `viewBox` 0 0 160 220; batang melengkung dari kiri-bawah ke kanan-atas.
 * Warna lewat `currentColor` supaya mengikuti token tema.
 */
export function Sprig({
  className = "",
  mirrored = false,
}: {
  className?: string;
  mirrored?: boolean;
}) {
  const cx = 20;
  const cy = -120;
  const ex = 80;
  const ey = -200;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 160 220"
      width={160}
      height={220}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={mirrored ? { transform: "scaleX(-1)" } : undefined}
    >
      <g transform="translate(40 214)">
        <path d={`M0 0 Q ${cx} ${cy} ${ex} ${ey}`} />
        {LEAVES.map((leaf) => {
          const p = stemPoint(leaf.t, cx, cy, ex, ey);
          const rot = p.angle + leaf.side * 52;
          return (
            <g
              key={leaf.t}
              transform={`translate(${p.x} ${p.y}) rotate(${rot}) scale(${leaf.size})`}
            >
              <path d={LEAF_PATH} fill="currentColor" fillOpacity={0.14} />
              <path d={LEAF_VEIN} strokeOpacity={0.55} />
            </g>
          );
        })}
        <path
          d="M80 -200 C 84 -214 94 -218 100 -216 C 98 -206 90 -200 80 -200 Z"
          fill="currentColor"
          fillOpacity={0.14}
        />
      </g>
    </svg>
  );
}

/** Pembatas bagian: dua ranting kecil bertolak punggung dengan titik di tengah. */
export function SprigDivider({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 200 24"
      width={200}
      height={24}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.1}
      strokeLinecap="round"
    >
      <path d="M96 12 H 44 C 36 12 30 8 24 4" />
      <path d="M104 12 H 156 C 164 12 170 8 176 4" />
      <path
        d="M62 12 C 60 5 54 2 48 2 C 50 8 55 12 62 12 Z"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <path
        d="M78 12 C 76 19 70 22 64 22 C 66 16 71 12 78 12 Z"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <path
        d="M138 12 C 140 5 146 2 152 2 C 150 8 145 12 138 12 Z"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <path
        d="M122 12 C 124 19 130 22 136 22 C 134 16 129 12 122 12 Z"
        fill="currentColor"
        fillOpacity={0.16}
      />
      <circle cx="100" cy="12" r="2.6" fill="currentColor" />
    </svg>
  );
}

/** Bingkai lengkung untuk inisial mempelai (pengganti foto sampai foto asli diunggah). */
export function ArchFrame({ initial, className = "" }: { initial: string; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 120 150"
      width={120}
      height={150}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.2}
    >
      <path
        d="M8 146 V 62 C 8 28 32 6 60 6 C 88 6 112 28 112 62 V 146 Z"
        fill="currentColor"
        fillOpacity={0.08}
      />
      <path
        d="M17 138 V 64 C 17 35 36 15 60 15 C 84 15 103 35 103 64 V 138 Z"
        strokeOpacity={0.45}
      />
      <text
        x="60"
        y="102"
        textAnchor="middle"
        fontSize="52"
        fill="currentColor"
        stroke="none"
        style={{ fontFamily: "var(--font-bt-display), Georgia, serif", fontStyle: "italic" }}
      >
        {initial}
      </text>
    </svg>
  );
}
