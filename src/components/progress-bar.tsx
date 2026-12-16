/** Bar progres 12px, sudut 4px. `onBrand` untuk di atas latar merek (trek dan isi putih). */
export function ProgressBar({
  percent,
  label,
  onBrand = false,
}: {
  percent: number;
  label: string;
  onBrand?: boolean;
}) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={`h-3 overflow-hidden rounded-sm ${onBrand ? "bg-white/30" : "bg-track"}`}
    >
      <div
        className={`h-full rounded-sm ${onBrand ? "bg-white" : "bg-primary"}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
