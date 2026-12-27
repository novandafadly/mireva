"use client";

import { withNetworkFallback } from "@/lib/upload-guard";
import { useCallback, useEffect, useRef, useState } from "react";
import { Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  catalogAudioUrl,
  MUSIC_ARRANGEMENTS,
  resolveTrackArrangement,
} from "@/invitation/music-arrangements";
import { resolveAudioContext } from "@/invitation/shared/compat";
import { createClient } from "@/lib/supabase/client";
import { prepareInvitationAudioUpload } from "./actions";
import {
  INVITATION_MAX_AUDIO_BYTES,
  INVITATION_MEDIA_BUCKET,
  resolveAudioMime,
  toAudioUploadFile,
} from "./media";
import type { MusicTrackKey } from "./schema";

export function InvitationMusicExtras({
  weddingId,
  trackKey,
  customAudioUrl,
  customAudioTitle,
  audioRightsConfirmed,
  availableCatalogTracks = [],
  canEdit,
  onChange,
}: {
  weddingId: string;
  trackKey: MusicTrackKey;
  customAudioUrl: string;
  customAudioTitle: string;
  audioRightsConfirmed: boolean;
  availableCatalogTracks?: readonly MusicTrackKey[];
  canEdit: boolean;
  onChange: (patch: {
    customAudioUrl?: string;
    customAudioTitle?: string;
    audioRightsConfirmed?: boolean;
  }) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);

  const [previewing, setPreviewing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stopPreview = useCallback(() => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (ctxRef.current) {
      void ctxRef.current.close();
      ctxRef.current = null;
    }
    setPreviewing(false);
  }, []);

  useEffect(() => {
    return () => stopPreview();
  }, [stopPreview, trackKey, customAudioUrl]);

  function startSynthPreview() {
    if (typeof window === "undefined") return;
    const arrangement = resolveTrackArrangement(trackKey);
    if (!arrangement) return;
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

    const chords = arrangement.chords ?? MUSIC_ARRANGEMENTS["melodi-senja"].chords;
    let index = 0;
    const playBar = () => {
      const chord = chords[index % chords.length]!;
      const barSec = arrangement.tempoMs / 1000;
      const now = ctx.currentTime + 0.02;
      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bassOsc.type = "sine";
      bassOsc.frequency.setValueAtTime(chord.bass, now);
      bassGain.gain.setValueAtTime(0.0001, now);
      bassGain.gain.exponentialRampToValueAtTime(0.045, now + 0.09);
      bassGain.gain.exponentialRampToValueAtTime(0.0001, now + barSec * 1.4);
      bassOsc.connect(bassGain);
      bassGain.connect(lowpass);
      bassOsc.start(now);
      bassOsc.stop(now + barSec * 1.45);

      const stepSec = barSec / chord.tones.length;
      chord.tones.forEach((freq, idx) => {
        const at = now + idx * stepSec * 0.85;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, at);
        osc.detune.setValueAtTime(-3, at);
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.028, at + 0.09);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + barSec * 1.15);
        osc.connect(gain);
        gain.connect(lowpass);
        osc.start(at);
        osc.stop(at + barSec * 1.2);
      });
      index += 1;
    };

    playBar();
    timerRef.current = window.setInterval(playBar, arrangement.tempoMs);
    setPreviewing(true);
  }

  async function togglePreview() {
    if (previewing) {
      stopPreview();
      return;
    }
    const targetUrl =
      trackKey === "custom"
        ? customAudioUrl || null
        : availableCatalogTracks.includes(trackKey)
          ? catalogAudioUrl(trackKey)
          : null;
    if (targetUrl && previewAudioRef.current) {
      previewAudioRef.current.src = targetUrl;
      try {
        await previewAudioRef.current.play();
        setPreviewing(true);
        return;
      } catch {
        if (trackKey === "custom") {
          setError("Gagal memutar pratinjau berkas audio. Pastikan format MP3/M4A/OGG valid.");
          return;
        }
      }
    }
    startSynthPreview();
  }

  async function handleFileChange(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!audioRightsConfirmed) {
      setError("Centang pernyataan izin/hak pakai terlebih dahulu sebelum mengunggah lagu.");
      return;
    }
    const mimeType = resolveAudioMime(file);
    if (!mimeType) {
      setError("Format audio harus MP3, M4A, atau OGG.");
      return;
    }
    if (file.size > INVITATION_MAX_AUDIO_BYTES) {
      setError("Ukuran berkas melebihi batas 5 MB. Kompres ke 64–96 kbps dulu ya.");
      return;
    }

    setUploading(true);
    try {
      const ticket = await withNetworkFallback(
        () =>
          prepareInvitationAudioUpload(weddingId, {
            mimeType,
            size: file.size,
            rightsConfirmed: true,
          }),
        { error: "generic" as const },
      );
      if ("error" in ticket) {
        setError(
          ticket.error === "forbidden"
            ? "Kamu nggak punya izin buat mengunggah audio undangan."
            : "Gagal menyiapkan unggahan audio. Coba lagi.",
        );
        return;
      }

      const uploadFailed = await withNetworkFallback(
        async () =>
          Boolean(
            (
              await createClient()
                .storage.from(INVITATION_MEDIA_BUCKET)
                .uploadToSignedUrl(ticket.path, ticket.token, toAudioUploadFile(file, mimeType))
            ).error,
          ),
        true,
      );
      if (uploadFailed) {
        setError("Unggahan audio gagal. Periksa koneksi internet, lalu coba lagi.");
        return;
      }

      const fallbackTitle = file.name.replace(/\.[^.]+$/, "").slice(0, 80);
      onChange({
        customAudioUrl: ticket.publicUrl,
        customAudioTitle: customAudioTitle.trim() || fallbackTitle,
        audioRightsConfirmed: true,
      });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  if (trackKey === "none") return null;

  return (
    <div className="flex flex-col gap-3">
      <audio ref={previewAudioRef} preload="none" loop className="hidden" />
      {trackKey !== "custom" || customAudioUrl ? (
        <div>
          <Button type="button" variant="outline" size="sm" onClick={() => void togglePreview()}>
            {previewing ? (
              <Square aria-hidden="true" className="size-3.5" />
            ) : (
              <Play aria-hidden="true" className="size-3.5" />
            )}
            {previewing ? "Hentikan pratinjau" : "Dengar pratinjau"}
          </Button>
        </div>
      ) : null}

      {trackKey === "custom" ? (
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
          <div className="flex flex-col gap-1">
            <Label htmlFor="custom-audio-title">Judul lagu (opsional, catatan studio)</Label>
            <Input
              id="custom-audio-title"
              value={customAudioTitle}
              maxLength={80}
              disabled={!canEdit}
              placeholder="Contoh: Instrumen Piano Pilihan Kami"
              onChange={(e) => onChange({ customAudioTitle: e.target.value })}
            />
          </div>

          <label className="flex items-start gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={audioRightsConfirmed}
              disabled={!canEdit}
              onChange={(e) => onChange({ audioRightsConfirmed: e.target.checked })}
              className="mt-0.5 size-4 accent-primary"
            />
            <span>
              Saya memastikan memiliki izin/hak pakai atas berkas audio ini dan bertanggung jawab
              penuh apabila mengunggah lagu berhak cipta.
            </span>
          </label>

          {canEdit ? (
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept=".mp3,.m4a,.ogg,audio/mpeg,audio/mp4,audio/ogg"
                disabled={uploading || !audioRightsConfirmed}
                aria-label="Unggah berkas musik MP3, M4A, atau OGG"
                className="sr-only"
                onChange={(e) => void handleFileChange(e.target.files?.[0])}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={uploading || !audioRightsConfirmed}
                onClick={() => fileRef.current?.click()}
              >
                {uploading
                  ? "Mengunggah audio…"
                  : customAudioUrl
                    ? "Ganti berkas audio"
                    : "Unggah MP3 / M4A / OGG"}
              </Button>
              {customAudioUrl ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={uploading}
                  onClick={() => onChange({ customAudioUrl: "", customAudioTitle: "" })}
                >
                  Hapus lagu
                </Button>
              ) : null}
            </div>
          ) : null}

          {customAudioUrl ? (
            <audio controls preload="none" src={customAudioUrl} className="w-full" />
          ) : null}

          <p className="text-[11px] text-muted-foreground">
            Maks. 5 MB (format MP3, M4A, atau OGG). Tips: kompres ke 64–96 kbps (target ≤ 2 MB) agar
            undangan tetap cepat dibuka tamu lewat WhatsApp dan hemat kuota bandwidth. Jangan lupa
            klik <strong>Simpan</strong> setelah mengunggah.
          </p>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-xs font-semibold text-soon">
          {error}
        </p>
      ) : null}
    </div>
  );
}
