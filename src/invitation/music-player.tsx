"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import type { MusicTrackKey } from "@/features/invitation/schema";
import { MUSIC_ARRANGEMENTS, resolveTrackArrangement } from "./music-arrangements";
import { resolveAudioContext } from "./shared/compat";

/**
 * Pemutar musik bawaan royalty-free berbasis Web Audio API (DG-10).
 * Selalu opt-in: tidak pernah diputar otomatis saat halaman dimuat (D-014).
 * Memakai akor polifonik hangat berfilter rendah (0 KB jaringan).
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
   * tamu (D-014), bukan pemutaran otomatis.
   */
  startSignal?: number;
}) {
  const [playing, setPlaying] = useState(false);
  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);

  const stop = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (ctxRef.current) {
      void ctxRef.current.close();
      ctxRef.current = null;
    }
    setPlaying(false);
  }, []);

  useEffect(() => stop, [stop]);

  const start = useCallback(() => {
    if (typeof window === "undefined") return;
    const arrangement = resolveTrackArrangement(trackKey);
    if (!arrangement || ctxRef.current) return;

    const AudioCtx = resolveAudioContext(window);
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    ctxRef.current = ctx;
    void ctx.resume();

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.55, ctx.currentTime);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.setValueAtTime(arrangement.filterHz, ctx.currentTime);
    lowpass.Q.setValueAtTime(0.7, ctx.currentTime);

    lowpass.connect(masterGain);
    masterGain.connect(ctx.destination);

    const scheduleVoice = (
      frequency: number,
      startAt: number,
      durationSec: number,
      peak: number,
      type: OscillatorType,
      detuneCents = 0,
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, startAt);
      if (detuneCents !== 0) osc.detune.setValueAtTime(detuneCents, startAt);

      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.09);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);

      osc.connect(gain);
      gain.connect(lowpass);
      osc.start(startAt);
      osc.stop(startAt + durationSec + 0.08);
    };

    const chords = arrangement.chords ?? MUSIC_ARRANGEMENTS["melodi-senja"].chords;
    let chordIndex = 0;

    const playBar = () => {
      const chord = chords[chordIndex % chords.length]!;
      const barSec = arrangement.tempoMs / 1000;
      const now = ctx.currentTime + 0.02;

      // Nada bas lembut sebagai fondasi akor.
      scheduleVoice(chord.bass, now, barSec * 1.4, 0.045, "sine");

      // Arpeggio lambat dengan sedikit detune agar terdengar hangat, bukan nada tunggal kaku.
      const stepSec = barSec / chord.tones.length;
      chord.tones.forEach((freq, idx) => {
        const at = now + idx * stepSec * 0.85;
        scheduleVoice(freq, at, barSec * 1.15, 0.028, "triangle", -3);
        scheduleVoice(freq * 2, at + 0.01, barSec * 0.65, 0.007, "sine", 4);
      });

      chordIndex += 1;
    };

    playBar();
    timerRef.current = window.setInterval(playBar, arrangement.tempoMs);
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
