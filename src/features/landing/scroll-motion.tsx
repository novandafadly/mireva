"use client";

import { useEffect } from "react";

/**
 * Fallback ringan untuk peramban tanpa `animation-timeline: scroll()`,
 * sekaligus penanda seksi aktif di navigasi atas lewat `IntersectionObserver`.
 */
export function ScrollMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".lp-editorial");
    if (!root) return;

    const cleanups: (() => void)[] = [];

    // 1. Indikator seksi aktif di header desktop.
    const navLinks = Array.from(document.querySelectorAll<HTMLElement>("[data-nav-section]"));
    const sectionMap = new Map<string, HTMLElement>();
    for (const link of navLinks) {
      const id = link.dataset.navSection;
      if (!id) continue;
      const section = document.getElementById(id);
      if (section) sectionMap.set(id, section);
    }

    if (sectionMap.size > 0 && "IntersectionObserver" in window) {
      const setActive = (activeId: string | null) => {
        for (const link of navLinks) {
          if (activeId && link.dataset.navSection === activeId) {
            link.dataset.active = "true";
          } else {
            delete link.dataset.active;
          }
        }
      };

      const observer = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((entry) => entry.isIntersecting)
            .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
          if (visible[0]?.target.id) {
            setActive(visible[0].target.id);
          }
        },
        { rootMargin: "-25% 0px -55% 0px", threshold: [0.1, 0.35, 0.6] },
      );

      for (const section of sectionMap.values()) observer.observe(section);
      cleanups.push(() => observer.disconnect());
    }

    // 2. Fallback parallax JS hanya bila browser belum mendukung animation-timeline: scroll().
    if (
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
      !CSS.supports("animation-timeline", "scroll()")
    ) {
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
      cleanups.push(() => {
        if (frame) window.cancelAnimationFrame(frame);
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onScroll);
      });
    }

    return () => {
      for (const fn of cleanups) fn();
    };
  }, []);

  return null;
}
