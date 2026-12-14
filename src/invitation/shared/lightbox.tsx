"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import "./shared.css";
import { closeModalSafely, openModalSafely } from "./compat";

export type LightboxImage = { url: string; alt: string };

export type LightboxLabels = {
  close: string;
  prev: string;
  next: string;
};

type LightboxState = { openAt: (index: number) => void };
const LightboxContext = createContext<LightboxState | null>(null);

/**
 * Pembungkus galeri: menyediakan dialog layar penuh (elemen <dialog> asli, jadi fokus
 * terkunci dan Escape menutup). Gambar tetap dirender oleh server di dalam `children`,
 * masing-masing dibungkus `LightboxTrigger`.
 */
export function LightboxGroup({
  images,
  labels,
  children,
}: {
  images: LightboxImage[];
  labels: LightboxLabels;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const [index, setIndex] = useState(0);
  const count = images.length;

  const openAt = useCallback((next: number) => {
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    setIndex(next);
    if (dialogRef.current) openModalSafely(dialogRef.current);
  }, []);

  const step = useCallback(
    (delta: number) => setIndex((current) => (current + delta + count) % count),
    [count],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onKey = (event: KeyboardEvent) => {
      if (!dialog.open) return;
      if (event.key === "ArrowRight") step(1);
      if (event.key === "ArrowLeft") step(-1);
      if (event.key === "Escape" && typeof dialog.showModal !== "function")
        closeModalSafely(dialog);
    };
    const onClose = () => returnFocusRef.current?.focus();
    window.addEventListener("keydown", onKey);
    dialog.addEventListener("close", onClose);
    return () => {
      window.removeEventListener("keydown", onKey);
      dialog.removeEventListener("close", onClose);
    };
  }, [step]);

  const current = images[index];

  return (
    <LightboxContext.Provider value={{ openAt }}>
      {children}
      <dialog ref={dialogRef} className="iv-lightbox" aria-label={current?.alt}>
        <div className="iv-lightbox-stage">
          {current ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={current.url} alt={current.alt} className="iv-lightbox-img" />
          ) : null}
          <button
            type="button"
            className="iv-lightbox-btn iv-lightbox-close"
            aria-label={labels.close}
            onClick={() => dialogRef.current && closeModalSafely(dialogRef.current)}
          >
            <span aria-hidden="true">×</span>
          </button>
          {count > 1 ? (
            <>
              <button
                type="button"
                className="iv-lightbox-btn iv-lightbox-prev"
                aria-label={labels.prev}
                onClick={() => step(-1)}
              >
                <span aria-hidden="true">‹</span>
              </button>
              <button
                type="button"
                className="iv-lightbox-btn iv-lightbox-next"
                aria-label={labels.next}
                onClick={() => step(1)}
              >
                <span aria-hidden="true">›</span>
              </button>
              <p className="iv-lightbox-count" aria-live="polite">
                {index + 1} / {count}
              </p>
            </>
          ) : null}
        </div>
      </dialog>
    </LightboxContext.Provider>
  );
}

/** Membungkus satu gambar galeri agar bisa dibuka di lightbox. */
export function LightboxTrigger({
  index,
  label,
  className,
  children,
}: {
  index: number;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const ctx = useContext(LightboxContext);
  if (!ctx) throw new Error("LightboxTrigger harus berada di dalam <LightboxGroup>.");
  return (
    <button
      type="button"
      className={`iv-lightbox-trigger${className ? ` ${className}` : ""}`}
      aria-label={label}
      onClick={() => ctx.openAt(index)}
    >
      {children}
    </button>
  );
}
