/** Tag hitung mundur "H-110": jarak tugas ke hari H. */
export function HTag({ days, title }: { days: number; title?: string }) {
  if (days < 0) return null;
  return (
    <span
      title={title}
      className="rounded-sm border border-input px-1 font-mono text-xs leading-4 whitespace-nowrap text-muted-foreground"
    >
      {days === 0 ? "H" : `H-${days}`}
    </span>
  );
}
