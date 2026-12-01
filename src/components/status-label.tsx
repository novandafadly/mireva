import { AlertCircle, Clock } from "lucide-react";
import type { ReactNode } from "react";

/** Status tidak pernah hanya warna: terlambat memakai ikon peringatan. */
export function LateLabel({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 font-semibold whitespace-nowrap text-late">
      <AlertCircle aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.5} />
      {children}
    </span>
  );
}

/** Menjelang tenggat: teks kuning tua dengan ikon jam. */
export function SoonLabel({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 font-semibold whitespace-nowrap text-soon">
      <Clock aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.5} />
      {children}
    </span>
  );
}
