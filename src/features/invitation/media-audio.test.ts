import { describe, expect, it } from "vitest";
import { resolveAudioMime, toAudioUploadFile } from "./media";

describe("toAudioUploadFile", () => {
  it("memaksa tipe MIME yang sudah dinormalisasi, bukan tipe asli browser", async () => {
    const original = new File([new Uint8Array([1, 2, 3])], "lagu.m4a", { type: "audio/x-m4a" });
    const mimeType = resolveAudioMime(original);
    expect(mimeType).toBe("audio/mp4");

    const body = toAudioUploadFile(original, mimeType!);
    expect(body.type).toBe("audio/mp4");
    expect(body.name).toBe("lagu.m4a");
    expect(body.size).toBe(3);
  });

  it("mengubah audio/mp3 menjadi audio/mpeg yang diizinkan bucket", () => {
    const original = new File([new Uint8Array(4)], "lagu.mp3", { type: "audio/mp3" });
    expect(toAudioUploadFile(original, "audio/mpeg").type).toBe("audio/mpeg");
  });

  it("tetap benar bila browser tidak memberi tipe sama sekali", () => {
    const original = new File([new Uint8Array(4)], "lagu.ogg", { type: "" });
    const mimeType = resolveAudioMime(original);
    expect(mimeType).toBe("audio/ogg");
    expect(toAudioUploadFile(original, mimeType!).type).toBe("audio/ogg");
  });
});
