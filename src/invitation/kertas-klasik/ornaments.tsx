type Props = { className?: string };

const TAU = Math.PI * 2;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Dua cabang daun mengitari bagian bawah segel; sudut dalam derajat dari sumbu x (y ke bawah). */
function laurel(radius: number, centre: number) {
  const leaves: { x: number; y: number; rot: number; key: string }[] = [];
  for (let i = 0; i < 7; i += 1) {
    const deg = 98 + i * 10;
    for (const side of [1, -1]) {
      const angle = side === 1 ? deg : 180 - deg;
      const rad = (angle / 360) * TAU;
      leaves.push({
        x: r2(centre + radius * Math.cos(rad)),
        y: r2(centre + radius * Math.sin(rad)),
        rot: r2(angle - 90 + side * 28),
        key: `${side}-${i}`,
      });
    }
  }
  return leaves;
}

/** Segel monogram bergaya ukiran: cincin bergaris, daun laurel, dan inisial pasangan. */
export function Monogram({
  a,
  b,
  className,
}: Props & {
  a: string;
  b: string;
}) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor">
        <circle cx="100" cy="100" r="96" strokeWidth="1.6" />
        <circle cx="100" cy="100" r="91" strokeWidth="0.6" />
        <circle cx="100" cy="100" r="84" strokeWidth="4" strokeDasharray="1.6 3.7" opacity="0.7" />
        <circle cx="100" cy="100" r="77" strokeWidth="0.8" />
      </g>
      <g fill="currentColor" opacity="0.8">
        {laurel(66, 100).map((leaf) => (
          <ellipse
            key={leaf.key}
            cx={leaf.x}
            cy={leaf.y}
            rx="6"
            ry="2.2"
            transform={`rotate(${leaf.rot} ${leaf.x} ${leaf.y})`}
          />
        ))}
      </g>
      <g fill="currentColor" className="kk-seal-letters" textAnchor="middle">
        <text x="68" y="112" fontSize="46">
          {a}
        </text>
        <text x="132" y="112" fontSize="46">
          {b}
        </text>
        <text x="100" y="108" fontSize="22" className="kk-seal-amp">
          &amp;
        </text>
      </g>
    </svg>
  );
}

/** Stempel bulat dengan nama mengitari cincin, untuk penutup. */
export function Stamp({
  a,
  b,
  ringText,
  className,
}: Props & {
  a: string;
  b: string;
  ringText: string;
}) {
  const reps = Math.max(1, Math.ceil(26 / Math.max(ringText.length, 1)));
  const line = Array.from({ length: reps }, () => ringText).join("  •  ") + "  •  ";
  const size = r2(Math.min(11, 470 / (line.length * 0.82)));
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true" focusable="false">
      <defs>
        <path id="kk-stamp-ring" d="M100,100 m-72,0 a72,72 0 1,1 144,0 a72,72 0 1,1 -144,0" />
      </defs>
      <g fill="none" stroke="currentColor">
        <circle cx="100" cy="100" r="96" strokeWidth="2.4" />
        <circle cx="100" cy="100" r="90" strokeWidth="0.7" />
        <circle cx="100" cy="100" r="52" strokeWidth="0.9" />
      </g>
      <text
        fill="currentColor"
        fontSize={size}
        letterSpacing="1"
        className="kk-stamp-ring"
        dominantBaseline="middle"
      >
        <textPath href="#kk-stamp-ring" textLength="452" lengthAdjust="spacing">
          {line}
        </textPath>
      </text>
      <g fill="currentColor" className="kk-seal-letters" textAnchor="middle">
        <text x="78" y="112" fontSize="36">
          {a}
        </text>
        <text x="122" y="112" fontSize="36">
          {b}
        </text>
        <text x="100" y="106" fontSize="16" className="kk-seal-amp">
          &amp;
        </text>
      </g>
    </svg>
  );
}

/** Pembatas: garis tipis, belah ketupat, garis tipis. */
export function Fleuron({ className }: Props) {
  return (
    <svg viewBox="0 0 160 14" className={className} aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="0.8">
        <path d="M2 7H64M96 7H158" />
        <path d="M80 1.5 85.5 7 80 12.5 74.5 7Z" />
      </g>
      <g fill="currentColor">
        <circle cx="68" cy="7" r="1.4" />
        <circle cx="92" cy="7" r="1.4" />
        <circle cx="80" cy="7" r="1.6" />
      </g>
    </svg>
  );
}
