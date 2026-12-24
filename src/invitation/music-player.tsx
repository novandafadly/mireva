"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import type { MusicTrackKey } from "@/features/invitation/schema";
import { catalogAudioUrl, MUSIC_ARRANGEMENTS, resolveTrackArrangement } from "./music-arrangements";
import { resolveAudioContext } from "./shared/compat";

export type MusicController = {
  play: () => void;
  stop: () => void;
};

/**
 * Pemutar musik undangan opt-in (D-014, DG-10 — tanpa pemutaran otomatis saat halaman dimuat).
 * - Untuk trek `custom`: memutar berkas MP3/M4A/OGG unggahan pasangan via elemen `<audio>`.
 * - Untuk trek katalog: otomatis memakai `/audio/<key>.mp3` jika tersedia, atau jatuh mulus
 *   ke aransemen polifonik Web Audio API (0 KB unduhan) agar tidak pernah sunyi.
 * - Otomatis menjeda saat tab berpindah ke latar belakang (`visibilitychange`).
 */
export function InvitationMusicToggle({
  trackKey,
  audioUrl,
  accent,
  playLabel,
  muteLabel,
  startSignal = 0,
  controllerRef,
}: {
  trackKey: MusicTrackKey;
  audioUrl?: string;
  accent: string;
  playLabel: string;
  muteLabel: string;
  startSignal?: number;
  controllerRef?: React.MutableRefObject<MusicController | null>;
}) {
  const [playing, setPlaying] = useState(false);
  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const catalogAvailableRef = useRef<string | null>(null);
  const activeModeRef = useRef<"audio" | "synth" | null>(null);
  const pausedByVisibilityRef = useRef(false);

  const builtInMp3 = catalogAudioUrl(trackKey);
  const customSafeUrl =
    trackKey === "custom" && audioUrl && /^https?:\/\//i.test(audioUrl) ? audioUrl : null;

  // Cek ringan ketersediaan file katalog MP3 (HEAD, 0 byte audio diunduh).
  useEffect(() => {
    if (!builtInMp3) {
      catalogAvailableRef.current = null;
      return;
    }
    let cancelled = false;
    fetch(builtInMp3, { method: "HEAD" })
      .then((res) => {
        if (!cancelled) catalogAvailableRef.current = res.ok ? builtInMp3 : null;
      })
      .catch(() => {
        if (!cancelled) catalogAvailableRef.current = null;
      });
    return () => {
      cancelled = true;
    };
  }, [builtInMp3]);

  const stop = useCallback(() => {
    pausedByVisibilityRef.current = false;
    activeModeRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
    }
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

  const startSynth = useCallback(() => {
    if (typeof window === "undefined") return;
    const arrangement = resolveTrackArrangement(trackKey);
    if (!arrangement || ctxRef.current) return;

    const AudioCtx = resolveAudioContext(window);
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    ctxRef.current = ctx;
    activeModeRef.current = "synth";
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
      if (ctx.state === "suspended") return;
      const chord = chords[chordIndex % chords.length]!;
      const barSec = arrangement.tempoMs / 1000;
      const now = ctx.currentTime + 0.02;

      scheduleVoice(chord.bass, now, barSec * 1.4, 0.045, "sine");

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

  const start = useCallback(() => {
    if (typeof window === "undefined") return;
    pausedByVisibilityRef.current = false;
    const targetMp3 =
      customSafeUrl ??
      (builtInMp3 && catalogAvailableRef.current === builtInMp3 ? builtInMp3 : null);

    if (targetMp3 && audioRef.current) {
      if (audioRef.current.src !== targetMp3 && !audioRef.current.src.endsWith(targetMp3)) {
        audioRef.current.src = targetMp3;
      }
      activeModeRef.current = "audio";
      audioRef.current.loop = true;
      const playPromise = audioRef.current.play();
      setPlaying(true);
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          activeModeRef.current = null;
          if (builtInMp3) {
            startSynth();
          } else {
            setPlaying(false);
          }
        });
      }
      return;
    }

    startSynth();
  }, [builtInMp3, customSafeUrl, startSynth]);

  useEffect(() => {
    if (!controllerRef) return;
    controllerRef.current = { play: start, stop };
    return () => {
      controllerRef.current = null;
    };
  }, [controllerRef, start, stop]);

  useEffect(() => stop, [stop]);

  // Jeda musik saat tab/webview disembunyikan (hemat baterai & sopan saat pengguna pindah chat).
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        if (activeModeRef.current === "audio" && audioRef.current && !audioRef.current.paused) {
          audioRef.current.pause();
          pausedByVisibilityRef.current = true;
        } else if (activeModeRef.current === "synth" && ctxRef.current?.state === "running") {
          void ctxRef.current.suspend();
          pausedByVisibilityRef.current = true;
        }
      } else if (pausedByVisibilityRef.current) {
        pausedByVisibilityRef.current = false;
        if (activeModeRef.current === "audio" && audioRef.current) {
          void audioRef.current.play().catch(() => setPlaying(false));
        } else if (activeModeRef.current === "synth" && ctxRef.current?.state === "suspended") {
          void ctxRef.current.resume();
        }
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const handledSignalRef = useRef(0);
  useEffect(() => {
    if (startSignal > handledSignalRef.current) {
      handledSignalRef.current = startSignal;
      start();
    }
  }, [startSignal, start]);

  if (trackKey === "none") return null;
  if (trackKey === "custom" && !customSafeUrl) return null;

  return (
    <>
      <audio ref={audioRef} preload="none" loop className="hidden" />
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
    </>
  );
}
