"use client";

import type { ReactNode } from "react";
import { clearPrivateCaches } from "@/lib/sw-cache-rules";

/**
 * Formulir keluar akun. Selain mengakhiri sesi di server, ia menghapus cache peramban yang bisa
 * memuat halaman pribadi supaya pengguna berikutnya di perangkat yang sama tidak melihatnya.
 * Cache crew dan antrean check-in yang belum terkirim sengaja tidak disentuh.
 */
export function SignOutForm({
  action,
  children,
}: {
  action: (formData: FormData) => void | Promise<void>;
  children: ReactNode;
}) {
  return (
    <form
      action={action}
      onSubmit={() => {
        if (typeof caches === "undefined") return;
        void clearPrivateCaches(caches).catch(() => undefined);
      }}
    >
      {children}
    </form>
  );
}
