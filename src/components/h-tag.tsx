/** Tag hitung mundur "H-110": jarak tugas ke hari H. */
export function HTag({ days, title }: { days: number; title?: string }) {
  if (days < 0) return null;
  return (
    <span
      title={title}
      className={
        days === 0
          ? "rounded-full bg-lime px-2.5 py-0.5 font-mono text-xs leading-4 font-semibold whitespace-nowrap text-foreground"
          : "rounded-full bg-muted px-2.5 py-0.5 font-mono text-xs leading-4 whitespace-nowrap text-muted-foreground"
      }
    >
      {days === 0 ? "H" : `H-${days}`}
    </span>
  );
}
