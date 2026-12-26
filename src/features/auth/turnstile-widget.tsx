"use client";

import { useCallback, useEffect, useRef } from "react";
import Script from "next/script";

type TurnstileApi = {
  render: (container: HTMLElement, options: { sitekey: string }) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
};

function turnstileApi(): TurnstileApi | undefined {
  return (window as unknown as { turnstile?: TurnstileApi }).turnstile;
}

/**
 * Widget Cloudflare Turnstile untuk formulir auth. Dirender secara eksplisit per widget, bukan
 * lewat pemindaian otomatis saat skrip dimuat: pindah halaman lewat Link tidak memuat ulang skrip,
 * dan halaman masuk punya dua formulir, jadi tiap widget memegang id-nya sendiri untuk render,
 * reset, dan hapus. Tokennya masuk ke field `cf-turnstile-response` dan diteruskan server ke
 * Auth, yang memverifikasinya sendiri (token sekali pakai).
 * `resetKey` berubah setiap ada jawaban baru dari server supaya token baru diminta.
 */
export function TurnstileWidget({ siteKey, resetKey }: { siteKey: string; resetKey: unknown }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);

  const renderWidget = useCallback(() => {
    const api = turnstileApi();
    const container = containerRef.current;
    if (!api || !container || widgetIdRef.current !== null) return;
    widgetIdRef.current = api.render(container, { sitekey: siteKey });
  }, [siteKey]);

  // Skrip sudah ada (pindah halaman lewat Link): render langsung. Bila belum, onReady di bawah
  // yang merender setelah skrip selesai dimuat.
  useEffect(() => {
    renderWidget();
    return () => {
      const widgetId = widgetIdRef.current;
      widgetIdRef.current = null;
      if (widgetId !== null) turnstileApi()?.remove(widgetId);
    };
  }, [renderWidget]);

  useEffect(() => {
    const widgetId = widgetIdRef.current;
    if (widgetId !== null) turnstileApi()?.reset(widgetId);
  }, [resetKey]);

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={renderWidget}
      />
      <div ref={containerRef} />
    </>
  );
}
