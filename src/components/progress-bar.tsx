/** Bar progres pil 10px. `onBrand` untuk di atas kartu plum gelap (trek plum, isi lime). */
export function ProgressBar({
  percent,
  label,
  onBrand = false,
}: {
  percent: number;
  label: string;
  onBrand?: boolean;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      className={`h-2.5 overflow-hidden rounded-full ${onBrand ? "bg-plum-surface" : "bg-track"}`}
    >
      <div
        className={`h-full rounded-full ${onBrand ? "bg-lime" : "bg-primary"}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
