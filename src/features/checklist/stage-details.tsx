"use client";

import { useState, type ReactNode } from "react";

/**
 * Kotak tahap yang bisa dilipat. Keadaan buka/tutup hanya ditentukan sekali
 * (`defaultOpen`), supaya tahap tidak menutup sendiri saat tugas terakhirnya
 * selesai dan halaman dimuat ulang.
 */
export function StageDetails({
  defaultOpen,
  className,
  children,
}: {
  defaultOpen: boolean;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className={className}
    >
      {children}
    </details>
  );
}
