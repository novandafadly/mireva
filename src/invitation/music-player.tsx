"use client";
import { resolveAudioContext } from "./shared/compat";

import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import type { MusicTrackKey } from "@/features/invitation/schema";

const TRACK_PATTERNS: Record<
  Exclude<MusicTrackKey, "none">,
  { notes: number[]; tempoMs: number }
> = {
  "melodi-senja": {
    notes: [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66],
    tempoMs: 900,
  },
  "harmoni-pagi": {
    notes: [293.66, 369.99, 440.0, 587.33, 493.88, 440.0, 369.99, 329.63],
    tempoMs: 800,
  },
  "gamelan-lembut": {
    notes: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0],
    tempoMs: 1100,
  },
};

/**
 * Pemutar musik bawaan royalty-free berbasis Web Audio API (DG-10).
 * Selalu opt-in: tidak pernah autoplay (D-014).
 */
export function InvitationMusicToggle({
  trackKey,
  accent,
  playLabel,
  muteLabel,
  startSignal = 0,
}: {
  trackKey: MusicTrackKey;
  accent: string;
  playLabel: string;
  muteLabel: string;
  /**
   * Naik dari 0 saat tamu memilih "buka dengan musik" di cover. Tetap tindakan eksplisit
   * tamu (D-014), bukan autoplay saat halaman dimuat.
   */
  startSignal?: number;
}) {
  const [playing, setPlaying] = useState(false);
  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      if (ctxRef.current) void ctxRef.current.close();
    };
  }, []);

  const start = useCallback(() => {
    if (typeof window === "undefined" || trackKey === "none") return;
    const AudioCtx = resolveAudioContext(window);
    if (!AudioCtx) return;
    const pattern = TRACK_PATTERNS[trackKey];
    if (ctxRef.current) return;
    const ctx = new AudioCtx();
    ctxRef.current = ctx;
    void ctx.resume();
    let step = 0;

    const playNote = () => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(pattern.notes[step % pattern.notes.length]!, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.04, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + pattern.tempoMs / 1000);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + pattern.tempoMs / 1000 + 0.05);
      step += 1;
    };

    playNote();
    timerRef.current = window.setInterval(playNote, pattern.tempoMs);
    setPlaying(true);
  }, [trackKey]);

  const handledSignalRef = useRef(0);
  useEffect(() => {
    if (startSignal > handledSignalRef.current) {
      handledSignalRef.current = startSignal;
      start();
    }
  }, [startSignal, start]);

  if (trackKey === "none") return null;

  function stop() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (ctxRef.current) {
      void ctxRef.current.close();
      ctxRef.current = null;
    }
    setPlaying(false);
  }

  return (
    <button
      type="button"
      onClick={() => (playing ? stop() : start())}
      aria-pressed={playing}
      aria-label={playing ? muteLabel : playLabel}
      style={{ backgroundColor: accent }}
      className="fixed right-4 bottom-4 z-30 flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white shadow-md"
    >
      {playing ? (
        <Volume2 aria-hidden="true" className="size-4" />
      ) : (
        <VolumeX aria-hidden="true" className="size-4" />
      )}
      <span>{playing ? muteLabel : playLabel}</span>
    </button>
  );
}
