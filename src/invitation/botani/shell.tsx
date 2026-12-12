"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { MusicTrackKey } from "@/features/invitation/schema";
import { InvitationMusicToggle } from "../music-player";
import { Sprig } from "./ornaments";

export type ShellLabels = {
  weddingOf: string;
  greetingPrefix: string;
  open: string;
  openWithoutMusic: string;
  musicNote: string;
  musicPlay: string;
  musicMute: string;
};

/**
 * Pembungkus undangan: cover pembuka + kunci interaksi isi sampai tamu membukanya.
 * Musik hanya dimulai dari tombol eksplisit di cover (D-014), tidak pernah otomatis.
 */
export function InvitationShell({
  names,
  dateLabel,
  guestName,
  trackKey,
  accent,
  startOpen,
  labels,
  children,
}: {
  names: string;
  dateLabel: string | null;
  guestName: string | null;
  trackKey: MusicTrackKey;
  accent: string;
  startOpen: boolean;
  labels: ShellLabels;
  children: ReactNode;
}) {
  const [opened, setOpened] = useState(startOpen);
  const [musicSignal, setMusicSignal] = useState(0);
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const hasMusic = trackKey !== "none";

  useEffect(() => {
    if (opened) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    openButtonRef.current?.focus();
    return () => {
      root.style.overflow = previous;
    };
  }, [opened]);

  function open(withMusic: boolean) {
    if (withMusic && hasMusic) setMusicSignal((value) => value + 1);
    setOpened(true);
    window.scrollTo({ top: 0 });
    contentRef.current?.focus({ preventScroll: true });
  }

  return (
    <div className="bt-col" data-opened={opened ? "true" : "false"}>
      <noscript>
        <style>{".bt-cover{display:none!important}"}</style>
      </noscript>

      {!startOpen ? (
        <div
          className="bt-cover bt-band-dark"
          data-open={opened ? "true" : "false"}
          role="dialog"
          aria-modal="true"
          aria-label={labels.weddingOf}
          inert={opened}
        >
          <Sprig className="absolute -top-4 -left-6 w-44 opacity-45" />
          <Sprig mirrored className="absolute -right-6 -bottom-4 w-44 rotate-180 opacity-45" />
          <p className="bt-label bt-muted relative">{labels.weddingOf}</p>
          <p className="bt-cover-names bt-display relative">{names}</p>
          {dateLabel ? <p className="bt-muted relative text-base">{dateLabel}</p> : null}
          {guestName ? (
            <div className="bt-cover-guest relative">
              <span className="bt-muted text-sm">{labels.greetingPrefix}</span>
              <strong>{guestName}</strong>
            </div>
          ) : (
            <div className="h-8" />
          )}
          <button
            ref={openButtonRef}
            type="button"
            className="bt-btn bt-btn--solid relative"
            onClick={() => open(true)}
          >
            {labels.open}
          </button>
          {hasMusic ? (
            <div className="relative mt-3 flex flex-col items-center">
              <button type="button" className="bt-textbtn" onClick={() => open(false)}>
                {labels.openWithoutMusic}
              </button>
              <p className="bt-muted mt-1 max-w-64 text-xs">{labels.musicNote}</p>
            </div>
          ) : null}
        </div>
      ) : null}

      <div ref={contentRef} tabIndex={-1} inert={!opened} className="outline-none">
        {children}
      </div>

      {hasMusic ? (
        <InvitationMusicToggle
          trackKey={trackKey}
          accent={accent}
          playLabel={labels.musicPlay}
          muteLabel={labels.musicMute}
          startSignal={musicSignal}
        />
      ) : null}
    </div>
  );
}
