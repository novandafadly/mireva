import { readdirSync } from "node:fs";
import path from "node:path";
import {
  MUSIC_TRACK_KEYS,
  type InvitationSection,
  type MusicTrackKey,
} from "@/features/invitation/schema";
import { catalogAudioUrl } from "./music-arrangements";
import { musicAudioUrlOf, musicTrackOf } from "./shared/prepare";

function readPublicAudioFiles(): Set<string> {
  try {
    return new Set(readdirSync(path.join(process.cwd(), "public", "audio")));
  } catch {
    return new Set();
  }
}

export function filterCatalogAudioKeys(files: ReadonlySet<string>): MusicTrackKey[] {
  return MUSIC_TRACK_KEYS.filter((key) => {
    const url = catalogAudioUrl(key);
    return url !== null && files.has(path.basename(url));
  });
}

export function resolveMusicAudioUrlFromFiles(
  sections: InvitationSection[],
  files: ReadonlySet<string>,
): string | undefined {
  const customUrl = musicAudioUrlOf(sections);
  if (customUrl) return customUrl;
  const trackKey = musicTrackOf(sections);
  const url = catalogAudioUrl(trackKey);
  if (url && files.has(path.basename(url))) return url;
  return undefined;
}

/**
 * Daftar trek katalog yang berkas MP3 fisiknya benar-benar tersedia di `public/audio/`.
 * Menghindari permintaan `HEAD` 404 di browser tamu saat berkas audio belum ditambahkan.
 */
export function listAvailableCatalogAudioKeys(): MusicTrackKey[] {
  return filterCatalogAudioKeys(readPublicAudioFiles());
}

/** Mengembalikan URL audio siap putar: unggahan kustom atau MP3 katalog bila berkas fisiknya ada. */
export function resolveServerMusicAudioUrl(sections: InvitationSection[]): string | undefined {
  return resolveMusicAudioUrlFromFiles(sections, readPublicAudioFiles());
}
