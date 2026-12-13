import type { ReactNode } from "react";

/**
 * Ornamen geometris orisinal (digambar manual, bukan jiplakan motif batik mana pun):
 * lengkung runcing ala gunungan, kisi elips berulang mirip kawung, dan belah ketupat.
 * Warna lewat kelas CSS agar mengikuti token tema.
 */

/** Ubin kisi: empat kelopak elips yang bertemu di tengah, bisa disambung tanpa celah. */
function LatticeTile({ id }: { id: string }) {
  return (
    <pattern id={id} width="20" height="20" patternUnits="userSpaceOnUse">
      <g className="aa-lattice-stroke">
        <ellipse cx="10" cy="5" rx="3.2" ry="5" />
        <ellipse cx="10" cy="15" rx="3.2" ry="5" />
        <ellipse cx="5" cy="10" rx="5" ry="3.2" />
        <ellipse cx="15" cy="10" rx="5" ry="3.2" />
        <circle cx="10" cy="10" r="1.1" className="aa-lattice-dot" />
      </g>
    </pattern>
  );
}

const OUTER = "M10 400 V176 C10 118 128 94 150 6 C172 94 290 118 290 176 V400 Z";
const INNER = "M36 400 V180 C36 128 130 104 150 30 C170 104 264 128 264 180 V400 Z";

/**
 * Bingkai lengkung runcing: cincin berkisi di luar, bidang polos di dalam.
 * `children` diletakkan di dalam bidang polos; `photo` (opsional) mengisi bidang itu.
 */
export function ArchFrame({
  id,
  className = "",
  children,
  photo,
}: {
  id: string;
  className?: string;
  children?: ReactNode;
  photo?: ReactNode;
}) {
  return (
    <div className={`aa-arch ${className}`} data-photo={photo ? "true" : "false"}>
      <svg
        className="aa-arch-svg"
        viewBox="0 0 300 400"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <LatticeTile id={`${id}-lat`} />
        </defs>
        <path d={OUTER} className="aa-arch-ring" />
        <path d={OUTER} fill={`url(#${id}-lat)`} />
        <path d={INNER} className="aa-arch-field" />
        <path d={INNER} className="aa-arch-hair" />
        <path d={OUTER} className="aa-arch-hair" />
      </svg>
      {photo}
      <div className="aa-arch-body">{children}</div>
    </div>
  );
}

/** Definisi clip-path (satuan bounding box) agar foto mengikuti bentuk lengkung dalam. */
export function ArchClipDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
      <clipPath id="aa-arch-clip" clipPathUnits="objectBoundingBox">
        <path d="M0 1 V0.44 C0 0.27 0.44 0.2 0.5 0 C0.56 0.2 1 0.27 1 0.44 V1 Z" />
      </clipPath>
    </svg>
  );
}

/** Pembatas belah ketupat dengan garis di kiri dan kanan. */
export function DiamondDivider({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`aa-divider ${className}`}
      viewBox="0 0 160 16"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M0 8 H62 M98 8 H160" className="aa-divider-line" />
      <path d="M80 1 L87 8 L80 15 L73 8 Z" className="aa-divider-fill" />
      <path d="M66 8 L69.5 4.5 L73 8 L69.5 11.5 Z M87 8 L90.5 4.5 L94 8 L90.5 11.5 Z" />
    </svg>
  );
}

/** Tanda sudut pada bingkai foto. */
export function CornerMark({ corner }: { corner: "tl" | "tr" | "bl" | "br" }) {
  return (
    <svg
      className={`aa-corner aa-corner-${corner}`}
      viewBox="0 0 20 20"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M1 19 V1 H19" className="aa-corner-line" />
      <path d="M6 6 L9 9 L6 12 L3 9 Z" />
    </svg>
  );
}

/** Medali bulat berisi inisial, pengganti foto mempelai. */
export function InitialMedal({ initial }: { initial: string }) {
  return (
    <div className="aa-medal" aria-hidden="true">
      <span>{initial}</span>
    </div>
  );
}
