import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  INVITATION_AUDIO_MIME_TYPES,
  INVITATION_IMAGE_MIME_TYPES,
  INVITATION_IMAGE_SLOTS,
  INVITATION_MAX_AUDIO_BYTES,
  INVITATION_MAX_IMAGE_BYTES,
  INVITATION_MEDIA_BUCKET,
  extractInvitationMediaPaths,
  invitationAudioMetaSchema,
  invitationAudioPath,
  invitationImageMetaSchema,
  invitationMediaPath,
  isInvitationAudioPath,
  isInvitationMediaPath,
  pickImageCompressionProfile,
  resolveAudioMime,
} from "@/features/invitation/media";
import {
  catalogAudioUrl,
  MUSIC_ARRANGEMENTS,
  resolveTrackArrangement,
} from "@/invitation/music-arrangements";
import messages from "../../messages/id.json";

const WEDDING_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_WEDDING_ID = "22222222-2222-4222-8222-222222222222";
const FILE_ID = "33333333-3333-4333-8333-333333333333";

describe("media undangan (invitation-media)", () => {
  it("memakai bucket publik invitation-media dan batas 5 MB tanpa SVG/HTML", () => {
    expect(INVITATION_MEDIA_BUCKET).toBe("invitation-media");
    expect(INVITATION_MAX_IMAGE_BYTES).toBe(5 * 1024 * 1024);
    expect(INVITATION_MAX_AUDIO_BYTES).toBe(5 * 1024 * 1024);
    expect(INVITATION_IMAGE_MIME_TYPES).toEqual(["image/jpeg", "image/png", "image/webp"]);
    expect(INVITATION_AUDIO_MIME_TYPES).toEqual(["audio/mpeg", "audio/mp4", "audio/ogg"]);
    expect(INVITATION_IMAGE_SLOTS).toEqual(["cover", "partner-a", "partner-b", "gallery", "qris"]);
  });

  it("memvalidasi metadata unggahan dan menolak tipe berbahaya atau ukuran tidak sah", () => {
    expect(
      invitationImageMetaSchema.safeParse({
        slot: "cover",
        mimeType: "image/webp",
        size: 120_000,
      }).success,
    ).toBe(true);

    expect(
      invitationImageMetaSchema.safeParse({
        slot: "cover",
        mimeType: "image/svg+xml",
        size: 1000,
      }).success,
    ).toBe(false);

    expect(
      invitationImageMetaSchema.safeParse({
        slot: "qris",
        mimeType: "text/html",
        size: 500,
      }).success,
    ).toBe(false);

    expect(
      invitationImageMetaSchema.safeParse({
        slot: "gallery",
        mimeType: "image/jpeg",
        size: 0,
      }).success,
    ).toBe(false);

    expect(
      invitationImageMetaSchema.safeParse({
        slot: "gallery",
        mimeType: "image/jpeg",
        size: INVITATION_MAX_IMAGE_BYTES + 1,
      }).success,
    ).toBe(false);

    expect(
      invitationImageMetaSchema.safeParse({
        slot: "../etc",
        mimeType: "image/jpeg",
        size: 1000,
      }).success,
    ).toBe(false);
  });

  it("membentuk dan memverifikasi path sesuai kebijakan RLS private.invitation_media_access", () => {
    const path = invitationMediaPath(WEDDING_ID, "cover", FILE_ID, "image/webp");
    expect(path).toBe(`${WEDDING_ID}/cover/${FILE_ID}.webp`);
    expect(path).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/.+$/);
    expect(isInvitationMediaPath(path, WEDDING_ID)).toBe(true);
    expect(isInvitationMediaPath(path, OTHER_WEDDING_ID)).toBe(false);
    expect(isInvitationMediaPath(`${WEDDING_ID}/../secret.webp`, WEDDING_ID)).toBe(false);
    expect(isInvitationMediaPath(`${WEDDING_ID}/cover/${FILE_ID}.svg`, WEDDING_ID)).toBe(false);
  });

  it("memvalidasi metadata dan path unggahan audio dengan kewajiban pernyataan hak pakai", () => {
    expect(
      invitationAudioMetaSchema.safeParse({
        mimeType: "audio/mpeg",
        size: 1_200_000,
        rightsConfirmed: true,
      }).success,
    ).toBe(true);

    expect(
      invitationAudioMetaSchema.safeParse({
        mimeType: "audio/mpeg",
        size: 1_200_000,
        rightsConfirmed: false,
      }).success,
    ).toBe(false);

    expect(
      invitationAudioMetaSchema.safeParse({
        mimeType: "audio/wav",
        size: 1000,
        rightsConfirmed: true,
      }).success,
    ).toBe(false);

    expect(
      invitationAudioMetaSchema.safeParse({
        mimeType: "audio/ogg",
        size: INVITATION_MAX_AUDIO_BYTES + 1,
        rightsConfirmed: true,
      }).success,
    ).toBe(false);

    const audioPath = invitationAudioPath(WEDDING_ID, FILE_ID, "audio/mpeg");
    expect(audioPath).toBe(`${WEDDING_ID}/audio/${FILE_ID}.mp3`);
    expect(isInvitationAudioPath(audioPath, WEDDING_ID)).toBe(true);
    expect(isInvitationAudioPath(audioPath, OTHER_WEDDING_ID)).toBe(false);
    expect(isInvitationAudioPath(`${WEDDING_ID}/audio/${FILE_ID}.wav`, WEDDING_ID)).toBe(false);
    expect(isInvitationAudioPath(`${WEDDING_ID}/../audio/${FILE_ID}.mp3`, WEDDING_ID)).toBe(false);

    expect(resolveAudioMime({ name: "lagu.mp3", type: "audio/mp3" })).toBe("audio/mpeg");
    expect(resolveAudioMime({ name: "lagu.m4a", type: "audio/x-m4a" })).toBe("audio/mp4");
    expect(resolveAudioMime({ name: "lagu.ogg", type: "" })).toBe("audio/ogg");
    expect(resolveAudioMime({ name: "lagu.wav", type: "audio/wav" })).toBeNull();

    const customUrl = `https://example.supabase.co/storage/v1/object/public/${INVITATION_MEDIA_BUCKET}/${audioPath}`;
    expect(
      extractInvitationMediaPaths([{ data: { customAudioUrl: customUrl } }], WEDDING_ID),
    ).toEqual([audioPath]);
  });

  it("menjaga ketajaman QRIS dengan PNG dan mengompresi foto ke WebP", () => {
    expect(pickImageCompressionProfile("qris")).toMatchObject({
      maxSide: 1200,
      preferredMime: "image/png",
      fallbackMime: "image/jpeg",
    });
    expect(pickImageCompressionProfile("cover")).toMatchObject({
      maxSide: 1600,
      preferredMime: "image/webp",
      fallbackMime: "image/jpeg",
    });
    expect(pickImageCompressionProfile("partner-a")).toMatchObject({
      maxSide: 960,
      preferredMime: "image/webp",
      fallbackMime: "image/jpeg",
    });
  });
});

describe("aransemen musik latar hangat (opt-in D-014)", () => {
  it("menyediakan aransemen polifonik berfilter rendah dan URL katalog untuk setiap trek aktif", () => {
    for (const key of [
      "canon-piano",
      "clair-de-lune",
      "akustik-hangat",
      "melodi-senja",
      "harmoni-pagi",
      "gamelan-lembut",
    ] as const) {
      const arrangement = MUSIC_ARRANGEMENTS[key];
      expect(arrangement.filterHz).toBeGreaterThanOrEqual(700);
      expect(arrangement.filterHz).toBeLessThanOrEqual(1600);
      expect(arrangement.chords.length).toBeGreaterThanOrEqual(4);
      for (const chord of arrangement.chords) {
        expect(chord.bass).toBeGreaterThan(60);
        expect(chord.tones.length).toBeGreaterThanOrEqual(3);
      }
      expect(resolveTrackArrangement(key)).toBe(arrangement);
      expect(catalogAudioUrl(key)).toBe(`/audio/${key}.mp3`);
    }
    expect(resolveTrackArrangement("none")).toBeNull();
    expect(resolveTrackArrangement("custom")).toBeNull();
    expect(catalogAudioUrl("none")).toBeNull();
    expect(catalogAudioUrl("custom")).toBeNull();
  });
});

describe("integrasi Paket 3 di kode & pesan", () => {
  it("server action memakai sesi RLS pengguna (tanpa service client) dan bucket invitation-media", () => {
    const source = readFileSync("src/features/invitation/actions.ts", "utf8");
    expect(source).toContain("prepareInvitationImageUpload");
    expect(source).toContain("createSignedUploadUrl");
    expect(source).toContain("INVITATION_MEDIA_BUCKET");
    expect(source).toContain("getPublicUrl");
    expect(source).not.toContain("createServiceClient");
  });

  it("komponen unggah memproses kompresi klien dan uploadToSignedUrl tanpa transition-all", () => {
    const source = readFileSync("src/features/invitation/media-upload.tsx", "utf8");
    expect(source).toContain("uploadToSignedUrl");
    expect(source).toContain("INVITATION_MEDIA_BUCKET");
    expect(source).toContain("createImageBitmap");
    expect(source).not.toContain("transition-all");
  });

  it("editor undangan memuat unggah foto, tautan upgrade premium, multi-rekening, dan field skema yang belum tampil", () => {
    const source = readFileSync("src/features/invitation/owner-forms.tsx", "utf8");
    expect(source).toContain("InvitationImageUploadField");
    expect(source).toContain("InvitationGalleryUploadField");
    expect(source).toContain("/pengaturan/paket");
    expect(source).toContain("addBankAccount");
    expect(source).toContain("story.data.title");
    expect(source).toContain("schedule.data.intro");
    expect(source).toContain("envelope.data.note");
    expect(source).not.toContain("transition-all");
  });

  it("pratinjau mendukung uji sampul pembuka (?cover=1) dan 5 template menghormati previewCover", () => {
    const previewPage = readFileSync(
      "src/app/app/w/[weddingId]/undangan/pratinjau/page.tsx",
      "utf8",
    );
    expect(previewPage).toContain("previewCover");
    expect(previewPage).toContain('query.cover === "1"');
    expect(previewPage).toContain('params.set("cover", "1")');

    for (const tpl of [
      "kertas-klasik",
      "daun-botani",
      "senja-terakota",
      "minimalis-modern",
      "adat-anggun",
      "sinema-hangat",
    ]) {
      const view = readFileSync(`src/invitation/${tpl}/view.tsx`, "utf8");
      expect(view, tpl).toContain("previewCover");
      expect(view, tpl).toContain("startOpen={isPreview && !previewCover}");
    }
  });

  it("pemutar musik tetap opt-in dengan low-pass filter dan compat webkitAudioContext", () => {
    const source = readFileSync("src/invitation/music-player.tsx", "utf8");
    expect(source).toContain("resolveAudioContext");
    expect(source).toContain("createBiquadFilter");
    expect(source).toContain("MUSIC_ARRANGEMENTS");
    expect(source).not.toContain("autoplay");
    expect(messages.invitation.editor.uploadImage).toBeTruthy();
    expect(messages.invitation.editor.upgradeTemplate).toBeTruthy();
    expect(messages.invitation.editor.addBankAccount).toBeTruthy();
    expect(messages.invitation.preview.testCover).toBeTruthy();
  });
});
