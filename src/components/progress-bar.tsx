/** Bar progres 12px, sudut 4px, sesuai desain. */
export function ProgressBar({ percent, label }: { percent: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="h-3 overflow-hidden rounded-sm bg-track"
    >
      <div className="h-full rounded-sm bg-primary" style={{ width: `${percent}%` }} />
    </div>
  );
}
