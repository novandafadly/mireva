"use client";

import { useEffect } from "react";

/**
 * Fallback ringan untuk peramban tanpa `animation-timeline: scroll()`.
 * Saat didukung secara native, gerak berjalan 100% di compositor CSS tanpa listener JS.
 */
export function ScrollMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".lp-editorial");
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (CSS.supports("animation-timeline", "scroll()")) return;

    root.dataset.lpJsScroll = "true";
    let frame = 0;

    const update = () => {
      frame = 0;
      const y = window.scrollY || 0;
      const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
      const pageProgress = Math.min(Math.max(y / maxScroll, 0), 1);
      const heroProgress = Math.min(Math.max(y / 640, 0), 1);
      root.style.setProperty("--lp-page-p", pageProgress.toFixed(4));
      root.style.setProperty("--lp-hero-p", heroProgress.toFixed(4));
    };

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return null;
}
