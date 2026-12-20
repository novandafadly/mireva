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

/**
 * Aransemen polifonik hangat untuk sintesis Web Audio bawaan (0 KB unduhan, tetap opt-in D-014).
 * Catatan: rekaman akustik berlisensi bebas royalti (MP3/OGG) menunggu pemilihan aset oleh pemilik.
 */
export const MUSIC_ARRANGEMENTS: Record<Exclude<MusicTrackKey, "none">, MusicArrangement> = {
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
      // Tangga nada pentatonis terinspirasi laras pelog lembut (frekuensi tenang & rendah).
      { bass: 130.81, tones: [261.63, 293.66, 392.0, 440.0] },
      { bass: 146.83, tones: [293.66, 329.63, 392.0, 523.25] },
      { bass: 164.81, tones: [261.63, 329.63, 392.0, 493.88] },
      { bass: 130.81, tones: [261.63, 329.63, 392.0, 440.0] },
    ],
  },
};

export function resolveTrackArrangement(trackKey: MusicTrackKey): MusicArrangement | null {
  if (trackKey === "none") return null;
  return MUSIC_ARRANGEMENTS[trackKey];
}
