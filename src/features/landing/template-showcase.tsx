"use client";

import Image from "next/image";
import { Check } from "lucide-react";
import { useState } from "react";

type TemplateKey =
  | "daun-botani"
  | "kertas-klasik"
  | "senja-terakota"
  | "minimalis-modern"
  | "nusantara"
  | "sinema-hangat";

type FrameVariant = "botani" | "klasik" | "terakota" | "minimalis" | "nusantara" | "sinema";

type TemplateStyle = {
  bg: string;
  fg: string;
  scrim: string;
  divider: string;
  btnBg: string;
  btnFg: string;
  btnRadius: string;
  swatchBg: string;
  swatchBorder: string;
  frameVariant: FrameVariant;
  useSansHeading?: boolean;
};

/** Palet dan karakter bingkai pratinjau template undangan (data produk, bukan warna chrome aplikasi). */
const TEMPLATE_STYLES: Record<TemplateKey, TemplateStyle> = {
  "daun-botani": {
    bg: "#1f3027",
    fg: "#f6f3ec",
    scrim: "linear-gradient(180deg, rgb(31 48 39 / 0.08) 0%, rgb(31 48 39 / 0.96) 100%)",
    divider: "rgb(246 243 236 / 0.28)",
    btnBg: "#f6f3ec",
    btnFg: "#1f3027",
    btnRadius: "999px",
    swatchBg: "#1f3027",
    swatchBorder: "rgb(0 0 0 / 0.14)",
    frameVariant: "botani",
  },
  "kertas-klasik": {
    bg: "#f5f1e8",
    fg: "#253d33",
    scrim: "linear-gradient(180deg, rgb(245 241 232 / 0.05) 0%, rgb(245 241 232 / 0.85) 100%)",
    divider: "rgb(37 61 51 / 0.3)",
    btnBg: "#2c493d",
    btnFg: "#f5f1e8",
    btnRadius: "4px",
    swatchBg: "#f3efe6",
    swatchBorder: "#2c493d",
    frameVariant: "klasik",
  },
  "senja-terakota": {
    bg: "#f4e9e1",
    fg: "#5c2e1c",
    scrim: "linear-gradient(180deg, rgb(244 233 225 / 0.04) 0%, rgb(244 233 225 / 0.55) 100%)",
    divider: "rgb(143 74 46 / 0.32)",
    btnBg: "#8f4a2e",
    btnFg: "#fdf7f2",
    btnRadius: "999px",
    swatchBg: "#8f4a2e",
    swatchBorder: "rgb(0 0 0 / 0.14)",
    frameVariant: "terakota",
  },
  "minimalis-modern": {
    bg: "#fafafa",
    fg: "#161616",
    scrim: "linear-gradient(180deg, rgb(250 250 250 / 0) 0%, rgb(250 250 250 / 0.25) 100%)",
    divider: "rgb(22 22 22 / 0.2)",
    btnBg: "#161616",
    btnFg: "#ffffff",
    btnRadius: "2px",
    swatchBg: "#1c1c1c",
    swatchBorder: "rgb(0 0 0 / 0.14)",
    frameVariant: "minimalis",
    useSansHeading: true,
  },
  nusantara: {
    bg: "#5b1d27",
    fg: "#f7ece2",
    scrim: "linear-gradient(180deg, rgb(91 29 39 / 0.12) 0%, rgb(91 29 39 / 0.9) 100%)",
    divider: "rgb(201 164 107 / 0.65)",
    btnBg: "#f7ece2",
    btnFg: "#5b1d27",
    btnRadius: "4px",
    swatchBg: "#5b1d27",
    swatchBorder: "#c9a46b",
    frameVariant: "nusantara",
  },
  "sinema-hangat": {
    bg: "#171311",
    fg: "#f4eee4",
    scrim: "linear-gradient(180deg, rgb(23 19 17 / 0.18) 0%, rgb(23 19 17 / 0.96) 100%)",
    divider: "rgb(228 207 169 / 0.42)",
    btnBg: "#e4cfa9",
    btnFg: "#171311",
    btnRadius: "999px",
    swatchBg: "#171311",
    swatchBorder: "#e4cfa9",
    frameVariant: "sinema",
  },
};

const TEMPLATE_KEYS: readonly TemplateKey[] = [
  "daun-botani",
  "kertas-klasik",
  "senja-terakota",
  "minimalis-modern",
  "nusantara",
  "sinema-hangat",
];

export type TemplateShowcaseCopy = {
  eyebrow: string;
  title: string;
  body: string;
  selectorLabel: string;
  photoAlt: string;
  previewEyebrow: string;
  previewCouple: string;
  previewToLabel: string;
  previewGuest: string;
  previewSession: string;
  previewCta: string;
  previewCalendar: string;
  previewGift: string;
  templates: Record<TemplateKey, { name: string; tag: string; date: string; note: string }>;
};

export function TemplateShowcase({ copy }: { copy: TemplateShowcaseCopy }) {
  const [active, setActive] = useState<TemplateKey>("sinema-hangat");
  const [tilt, setTilt] = useState("perspective(960px) rotateX(0deg) rotateY(0deg)");
  const style = TEMPLATE_STYLES[active];
  const info = copy.templates[active];
  const isLeftAligned = style.frameVariant === "minimalis";

  return (
    <section
      id="undangan"
      aria-labelledby="undangan-judul"
      className="border-t py-20 md:py-28"
      style={{
        borderColor: "var(--lp-line-soft)",
        backgroundColor: "var(--lp-surface-raised)",
      }}
    >
      <div className="mx-auto max-w-6xl px-5 md:px-10">
        <div className="grid grid-cols-1 items-center gap-12 md:grid-cols-12">
          <div className="lp-reveal-left order-2 md:order-1 md:col-span-6">
            <div className="font-mono text-xs" style={{ color: "var(--lp-accent-ink)" }}>
              {copy.eyebrow}
            </div>
            <h2
              id="undangan-judul"
              className="lp-display mt-3 text-[2rem] leading-[1.12] font-normal text-balance md:text-[2.5rem]"
              style={{ color: "var(--lp-ink)" }}
            >
              {copy.title}
            </h2>
            <p
              className="mt-4 text-[0.9375rem] leading-relaxed text-pretty"
              style={{ color: "var(--lp-ink-2)" }}
            >
              {copy.body}
            </p>

            <div
              className="mt-7 grid auto-rows-fr grid-cols-2 gap-2.5 sm:grid-cols-3"
              role="group"
              aria-label={copy.selectorLabel}
            >
              {TEMPLATE_KEYS.map((key) => {
                const tplStyle = TEMPLATE_STYLES[key];
                const tplCopy = copy.templates[key];
                const isSelected = active === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setActive(key)}
                    className="lp-tpl-btn relative flex h-full min-h-[5.25rem] flex-col items-start justify-between gap-2 px-3.5 py-2.5 text-left"
                  >
                    <div className="flex h-5 w-full items-center justify-between gap-2">
                      <span
                        className="size-4 shrink-0 rounded-full border"
                        style={{
                          backgroundColor: tplStyle.swatchBg,
                          borderColor: tplStyle.swatchBorder,
                        }}
                        aria-hidden="true"
                      />
                      {isSelected ? (
                        <span
                          className="flex size-5 shrink-0 items-center justify-center rounded-full"
                          style={{
                            backgroundColor: "var(--lp-lime)",
                            color: "var(--lp-lime-ink)",
                          }}
                          aria-hidden="true"
                        >
                          <Check className="size-3" strokeWidth={2.4} />
                        </span>
                      ) : null}
                    </div>
                    <span
                      className="text-xs leading-snug font-medium"
                      style={{ color: "var(--lp-ink)" }}
                    >
                      {tplCopy.name}
                      {tplCopy.tag ? (
                        <span
                          className="block text-[11px] font-normal"
                          style={{ color: "var(--lp-ink-muted)" }}
                        >
                          {tplCopy.tag}
                        </span>
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs leading-relaxed" style={{ color: "var(--lp-ink-muted)" }}>
                {info.note}
              </p>
              <a
                href={`/contoh/${active === "nusantara" ? "adat-anggun" : active}`}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 text-xs font-semibold underline underline-offset-4 transition-opacity hover:opacity-75"
                style={{ color: "var(--lp-accent-ink)" }}
              >
                Coba demo langsung &rarr;
              </a>
            </div>
          </div>

          <div className="lp-reveal-right order-1 flex justify-center md:order-2 md:col-span-6">
            <div
              className="w-full max-w-[310px] overflow-hidden rounded-[32px] border-[6px] transition-[transform,background-color,color] duration-300"
              style={{
                borderColor: "var(--lp-dark-panel)",
                backgroundColor: style.bg,
                color: style.fg,
                boxShadow: "var(--lp-shadow-frame)",
                transform: tilt,
              }}
              onPointerMove={(event) => {
                if (
                  event.pointerType !== "mouse" ||
                  window.matchMedia("(prefers-reduced-motion: reduce)").matches
                ) {
                  return;
                }
                const rect = event.currentTarget.getBoundingClientRect();
                const px = (event.clientX - rect.left) / rect.width - 0.5;
                const py = (event.clientY - rect.top) / rect.height - 0.5;
                setTilt(
                  `perspective(960px) rotateX(${(-py * 5).toFixed(2)}deg) rotateY(${(px * 6).toFixed(2)}deg)`,
                );
              }}
              onPointerLeave={() => setTilt("perspective(960px) rotateX(0deg) rotateY(0deg)")}
            >
              <div
                key={active}
                className="lp-swap relative"
                style={
                  style.frameVariant === "klasik" || style.frameVariant === "nusantara"
                    ? { padding: 12 }
                    : undefined
                }
              >
                <div
                  style={
                    style.frameVariant === "klasik"
                      ? {
                          borderColor: style.divider,
                          borderStyle: "double",
                          borderWidth: 3,
                          overflow: "hidden",
                        }
                      : style.frameVariant === "nusantara"
                        ? {
                            borderColor: style.divider,
                            borderStyle: "double",
                            borderWidth: 3,
                            borderRadius: 6,
                            overflow: "hidden",
                          }
                        : undefined
                  }
                >
                  {/* Variasi bingkai foto agar tiap template menampilkan karakter tata letak aslinya */}
                  {style.frameVariant === "sinema" ? (
                    <div className="relative h-60 overflow-hidden">
                      <Image
                        src="/images/landing/studio-padang.webp"
                        alt={copy.photoAlt}
                        width={900}
                        height={675}
                        sizes="310px"
                        unoptimized
                        className="size-full object-cover object-[72%_24%]"
                      />
                      <div
                        className="absolute inset-0"
                        style={{ background: style.scrim }}
                        aria-hidden="true"
                      />
                      <div
                        className="absolute inset-x-4 bottom-3 rounded-2xl border px-4 py-3 text-center backdrop-blur-md"
                        style={{
                          backgroundColor: "rgb(23 19 17 / 0.58)",
                          borderColor: "rgb(244 238 228 / 0.24)",
                        }}
                      >
                        <div className="text-[0.6875rem] tracking-[0.14em] uppercase opacity-90">
                          {copy.previewEyebrow}
                        </div>
                        <div className="lp-display mt-1 text-[2rem] leading-tight font-normal">
                          {copy.previewCouple}
                        </div>
                      </div>
                    </div>
                  ) : style.frameVariant === "terakota" ? (
                    <div className="px-6 pt-5">
                      <div className="relative mx-auto h-44 w-44 overflow-hidden rounded-t-full border border-black/10">
                        <Image
                          src="/images/landing/undangan-buket.webp"
                          alt={copy.photoAlt}
                          width={640}
                          height={853}
                          sizes="176px"
                          unoptimized
                          className="size-full object-cover object-center"
                        />
                        <div
                          className="absolute inset-0"
                          style={{ background: style.scrim }}
                          aria-hidden="true"
                        />
                      </div>
                      <div className="mt-4 text-center">
                        <div className="text-[0.6875rem] tracking-[0.14em] uppercase opacity-80">
                          {copy.previewEyebrow}
                        </div>
                        <div className="lp-display mt-1 text-[2rem] leading-tight font-normal">
                          {copy.previewCouple}
                        </div>
                      </div>
                    </div>
                  ) : style.frameVariant === "minimalis" ? (
                    <div className="px-5 pt-5">
                      <div
                        className="flex items-center justify-between border-b pb-2.5 text-[0.6875rem] tracking-[0.1em] uppercase opacity-75"
                        style={{ borderColor: style.divider }}
                      >
                        <span>{copy.previewEyebrow}</span>
                        <span className="font-mono">01</span>
                      </div>
                      <div className="relative mt-3 h-40 overflow-hidden">
                        <Image
                          src="/images/landing/undangan-buket.webp"
                          alt={copy.photoAlt}
                          width={640}
                          height={853}
                          sizes="270px"
                          unoptimized
                          className="size-full object-cover object-center grayscale contrast-105"
                        />
                      </div>
                      <div className="mt-3 text-left font-sans text-[1.85rem] leading-tight font-medium tracking-[-0.025em]">
                        {copy.previewCouple}
                      </div>
                    </div>
                  ) : (
                    <div
                      className={
                        style.frameVariant === "klasik"
                          ? "relative h-48 overflow-hidden"
                          : "relative h-56 overflow-hidden"
                      }
                    >
                      <Image
                        src="/images/landing/undangan-buket.webp"
                        alt={copy.photoAlt}
                        width={640}
                        height={853}
                        sizes="310px"
                        unoptimized
                        className="size-full object-cover object-center"
                      />
                      <div
                        className="absolute inset-0"
                        style={{ background: style.scrim }}
                        aria-hidden="true"
                      />
                      <div className="absolute inset-x-0 bottom-3 px-5 text-center">
                        <div className="text-[0.6875rem] tracking-[0.14em] uppercase opacity-90">
                          {copy.previewEyebrow}
                        </div>
                        <div className="lp-display mt-1 text-[2.05rem] leading-tight font-normal">
                          {copy.previewCouple}
                        </div>
                      </div>
                    </div>
                  )}

                  <div
                    className={
                      isLeftAligned ? "px-5 pt-2 pb-5 text-left" : "px-5 pt-3 pb-5 text-center"
                    }
                  >
                    <div className="text-xs opacity-85">{info.date}</div>

                    {style.frameVariant === "nusantara" ? (
                      <div
                        className="my-3.5 flex items-center justify-center gap-2"
                        aria-hidden="true"
                      >
                        <span className="h-px w-10" style={{ backgroundColor: style.divider }} />
                        <span
                          className="size-2 rotate-45"
                          style={{ backgroundColor: style.divider }}
                        />
                        <span className="h-px w-10" style={{ backgroundColor: style.divider }} />
                      </div>
                    ) : (
                      <div
                        className={isLeftAligned ? "my-3 h-px w-12" : "mx-auto my-3.5 h-px w-16"}
                        style={{ backgroundColor: style.divider }}
                        aria-hidden="true"
                      />
                    )}

                    <div className="text-xs opacity-80">{copy.previewToLabel}</div>
                    <div className="mt-0.5 text-base font-medium">{copy.previewGuest}</div>
                    <div className="mt-1 text-xs opacity-75">{copy.previewSession}</div>

                    <div
                      className="mt-5 flex w-full items-center justify-center py-2.5 text-xs font-medium tracking-wide"
                      style={{
                        borderRadius: style.btnRadius,
                        backgroundColor: style.btnBg,
                        color: style.btnFg,
                      }}
                    >
                      {copy.previewCta}
                    </div>
                    <div
                      className={
                        isLeftAligned
                          ? "mt-3 flex items-center gap-3 text-xs opacity-80"
                          : "mt-3 flex items-center justify-center gap-3 text-xs opacity-80"
                      }
                    >
                      <span>{copy.previewCalendar}</span>
                      <span aria-hidden="true">·</span>
                      <span>{copy.previewGift}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
