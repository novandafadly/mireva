"use client";

import { useEffect, useRef } from "react";

/**
 * Pesan galat formulir. Fokus pindah ke sini begitu muncul, sehingga pengguna pembaca layar dan
 * papan ketik tidak perlu mencari tahu mengapa kiriman tidak berhasil.
 */
export function FormError({
  className,
  children,
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: false });
  }, []);
  return (
    <p ref={ref} role="alert" tabIndex={-1} className={`${className ?? ""} outline-none`.trim()}>
      {children}
    </p>
  );
}

/** Memindahkan fokus ke blok galat berisi komponen lain (mis. Alert) begitu muncul. */
export function FocusOnMount({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <div ref={ref} tabIndex={-1} className="outline-none">
      {children}
    </div>
  );
}
