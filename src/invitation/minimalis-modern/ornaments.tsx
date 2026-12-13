/**
 * Hanya tanda silang kecil dan garis: dua goresan lurus, tanpa aset eksternal.
 * Dipakai sebagai tanda registrasi ala cetakan editorial.
 */

export function PlusMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 12 12"
      width="12"
      height="12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
      aria-hidden="true"
      className={className}
    >
      <path d="M6 0v12M0 6h12" />
    </svg>
  );
}

/** Pengganti foto: kotak polos dengan inisial raksasa dan tanda silang di sudut. */
export function InitialPlate({ initial, className }: { initial: string; className?: string }) {
  return (
    <div className={className} aria-hidden="true">
      <PlusMark className="mm-plate-mark mm-plate-mark--tl" />
      <PlusMark className="mm-plate-mark mm-plate-mark--br" />
      <span className="mm-plate-initial">{initial}</span>
    </div>
  );
}
