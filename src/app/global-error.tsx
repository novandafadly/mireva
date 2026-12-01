"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

/**
 * Error boundary tingkat root (menangkap galat pada root layout).
 * Sengaja tidak bergantung pada NextIntlClientProvider.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="id">
      <body className="flex min-h-dvh flex-col items-center justify-center bg-background p-6 font-sans text-foreground">
        <main className="flex max-w-md flex-col items-start gap-4">
          <h1 className="text-2xl font-semibold">Terjadi kesalahan tak terduga</h1>
          <p className="text-sm text-muted-foreground">
            Halaman tidak dapat dimuat saat ini. Coba muat ulang beberapa saat lagi.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            className="rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background"
          >
            Coba lagi
          </button>
        </main>
      </body>
    </html>
  );
}
