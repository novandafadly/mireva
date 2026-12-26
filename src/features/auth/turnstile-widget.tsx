"use client";

import { useEffect } from "react";
import Script from "next/script";

/**
 * Widget Cloudflare Turnstile untuk formulir auth. Tokennya masuk ke field
 * `cf-turnstile-response` dan diteruskan server ke Auth, yang memverifikasinya sendiri
 * (token hanya sekali pakai, jadi aplikasi tidak memverifikasi lebih dulu).
 * `resetKey` berubah setiap ada jawaban baru dari server supaya token baru diminta.
 */
export function TurnstileWidget({ siteKey, resetKey }: { siteKey: string; resetKey: unknown }) {
  useEffect(() => {
    const w = window as unknown as { turnstile?: { reset?: () => void } };
    w.turnstile?.reset?.();
  }, [resetKey]);

  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer />
      <div className="cf-turnstile" data-sitekey={siteKey} />
    </>
  );
}
