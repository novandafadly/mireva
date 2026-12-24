"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";
import "./globals.css";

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
        <main className="flex w-full max-w-md flex-col items-start gap-4 rounded-3xl border border-border bg-card p-8 shadow-card">
          <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em]">
            Terjadi kesalahan tak terduga
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Halaman tidak dapat dimuat saat ini. Coba muat ulang beberapa saat lagi.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            className="mt-1 inline-flex h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Coba lagi
          </button>
        </main>
      </body>
    </html>
  );
}
