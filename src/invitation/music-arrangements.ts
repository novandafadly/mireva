import type { MusicTrackKey } from "@/features/invitation/schema";

export type ChordVoicing = {
  bass: number;
  tones: readonly number[];
};

export type MusicArrangement = {
  tempoMs: number;
  filterHz: number;
  chords: readonly ChordVoicing[];
};

type BuiltInTrackKey = Exclude<MusicTrackKey, "none" | "custom">;

/**
 * Aransemen polifonik hangat untuk sintesis Web Audio bawaan (0 KB unduhan, tetap opt-in D-014).
 * Jika file MP3 bebas royalti dengan nama yang sama diletakkan di `public/audio/<key>.mp3`,
 * pemutar otomatis memakai file MP3 tersebut.
 */
export const MUSIC_ARRANGEMENTS: Record<BuiltInTrackKey, MusicArrangement> = {
  "canon-piano": {
    tempoMs: 1400,
    filterHz: 1200,
    chords: [
      { bass: 146.83, tones: [293.66, 369.99, 440.0, 587.33] }, // D
      { bass: 110.0, tones: [220.0, 277.18, 329.63, 440.0] }, // A
      { bass: 123.47, tones: [246.94, 293.66, 369.99, 493.88] }, // Bm
      { bass: 92.5, tones: [185.0, 220.0, 277.18, 369.99] }, // F#m
      { bass: 98.0, tones: [196.0, 246.94, 293.66, 392.0] }, // G
      { bass: 146.83, tones: [220.0, 293.66, 369.99, 440.0] }, // D
      { bass: 98.0, tones: [196.0, 246.94, 293.66, 392.0] }, // G
      { bass: 110.0, tones: [220.0, 277.18, 329.63, 440.0] }, // A
    ],
  },
  "clair-de-lune": {
    tempoMs: 1750,
    filterHz: 980,
    chords: [
      { bass: 138.59, tones: [277.18, 329.63, 415.3, 523.25] }, // Db maj7
      { bass: 123.47, tones: [246.94, 311.13, 369.99, 466.16] }, // B maj7 flavor
      { bass: 116.54, tones: [233.08, 277.18, 349.23, 415.3] }, // Bbm7
      { bass: 103.83, tones: [207.65, 261.63, 311.13, 415.3] }, // Ab7
    ],
  },
  "akustik-hangat": {
    tempoMs: 1320,
    filterHz: 1320,
    chords: [
      { bass: 98.0, tones: [196.0, 246.94, 293.66, 392.0] }, // G
      { bass: 146.83, tones: [220.0, 293.66, 369.99, 440.0] }, // D
      { bass: 164.81, tones: [196.0, 246.94, 329.63, 392.0] }, // Em
      { bass: 130.81, tones: [196.0, 261.63, 329.63, 392.0] }, // C
    ],
  },
  "melodi-senja": {
    tempoMs: 1450,
    filterHz: 1120,
    chords: [
      { bass: 130.81, tones: [261.63, 329.63, 392.0, 493.88] }, // Cmaj7
      { bass: 110.0, tones: [220.0, 261.63, 329.63, 392.0] }, // Am7
      { bass: 174.61, tones: [261.63, 329.63, 349.23, 440.0] }, // Fmaj7
      { bass: 196.0, tones: [246.94, 293.66, 392.0, 440.0] }, // Gadd9
    ],
  },
  "harmoni-pagi": {
    tempoMs: 1280,
    filterHz: 1260,
    chords: [
      { bass: 146.83, tones: [293.66, 369.99, 440.0, 554.37] }, // Dmaj7
      { bass: 123.47, tones: [246.94, 293.66, 369.99, 440.0] }, // Bm7
      { bass: 196.0, tones: [246.94, 293.66, 392.0, 493.88] }, // Gmaj7
      { bass: 110.0, tones: [220.0, 277.18, 329.63, 440.0] }, // A
    ],
  },
  "gamelan-lembut": {
    tempoMs: 1620,
    filterHz: 940,
    chords: [
      { bass: 130.81, tones: [261.63, 293.66, 392.0, 440.0] },
      { bass: 146.83, tones: [293.66, 329.63, 392.0, 523.25] },
      { bass: 164.81, tones: [261.63, 329.63, 392.0, 493.88] },
      { bass: 130.81, tones: [261.63, 329.63, 392.0, 440.0] },
    ],
  },
};

export function resolveTrackArrangement(trackKey: MusicTrackKey): MusicArrangement | null {
  if (trackKey === "none" || trackKey === "custom") return null;
  return MUSIC_ARRANGEMENTS[trackKey];
}

export function catalogAudioUrl(trackKey: MusicTrackKey): string | null {
  if (trackKey === "none" || trackKey === "custom") return null;
  return `/audio/${trackKey}.mp3`;
}
