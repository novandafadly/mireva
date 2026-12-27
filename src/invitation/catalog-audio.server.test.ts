import { describe, expect, it } from "vitest";
import type { InvitationSection } from "@/features/invitation/schema";
import {
  filterCatalogAudioKeys,
  listAvailableCatalogAudioKeys,
  resolveMusicAudioUrlFromFiles,
} from "./catalog-audio.server";

const musicSection = (data: Record<string, unknown>, visible = true) =>
  ({ id: "music-1", type: "music", visible, data }) as unknown as InvitationSection;

describe("catalog-audio.server", () => {
  it("mengembalikan kosong / undefined bila berkas MP3 katalog belum tersedia", () => {
    const files = new Set<string>(["README.md"]);
    expect(filterCatalogAudioKeys(files)).toEqual([]);
    expect(
      resolveMusicAudioUrlFromFiles([musicSection({ trackKey: "canon-piano" })], files),
    ).toBeUndefined();
    expect(listAvailableCatalogAudioKeys()).toEqual([]);
  });

  it("mengembalikan URL katalog hanya untuk berkas MP3 yang benar-benar ada", () => {
    const files = new Set<string>(["canon-piano.mp3", "gamelan-lembut.mp3"]);
    expect(filterCatalogAudioKeys(files)).toEqual(["canon-piano", "gamelan-lembut"]);
    expect(resolveMusicAudioUrlFromFiles([musicSection({ trackKey: "canon-piano" })], files)).toBe(
      "/audio/canon-piano.mp3",
    );
    expect(
      resolveMusicAudioUrlFromFiles([musicSection({ trackKey: "clair-de-lune" })], files),
    ).toBeUndefined();
    expect(
      resolveMusicAudioUrlFromFiles([musicSection({ trackKey: "canon-piano" }, false)], files),
    ).toBeUndefined();
  });

  it("tetap memprioritaskan URL audio kustom saat track custom aktif", () => {
    const files = new Set<string>(["canon-piano.mp3"]);
    const customUrl = "https://example.supabase.co/storage/v1/object/public/invitation-media/a.mp3";
    expect(
      resolveMusicAudioUrlFromFiles(
        [musicSection({ trackKey: "custom", customAudioUrl: customUrl })],
        files,
      ),
    ).toBe(customUrl);
    expect(
      resolveMusicAudioUrlFromFiles(
        [musicSection({ trackKey: "custom", customAudioUrl: "" })],
        files,
      ),
    ).toBeUndefined();
  });
});
