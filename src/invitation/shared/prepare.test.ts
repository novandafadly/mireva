import { describe, expect, it } from "vitest";
import {
  customHeroHeadline,
  dateParts,
  firstSessionStart,
  formatLongDate,
  galleryColumns,
  initialOf,
  musicAudioUrlOf,
  musicTrackOf,
  orderedSections,
} from "./prepare";
import type { InvitationSection } from "@/features/invitation/schema";

const base = (type: string, visible: boolean, data: object = {}) =>
  ({ id: `${type}-1`, type, visible, data }) as unknown as InvitationSection;

describe("formatLongDate", () => {
  it("memformat tanggal ISO tanpa waktu sebagai tanggal panjang Indonesia", () => {
    expect(formatLongDate("2027-06-12", "Asia/Jakarta")).toBe("12 Juni 2027");
  });
  it("mengembalikan null bila kosong dan teks asli bila tidak valid", () => {
    expect(formatLongDate(null, "Asia/Jakarta")).toBeNull();
    expect(formatLongDate("bukan tanggal", "Asia/Jakarta")).toBe("bukan tanggal");
  });
});

describe("dateParts", () => {
  it("memakai zona waktu pernikahan, bukan zona server", () => {
    // 17:30 UTC tanggal 11 sudah tanggal 12 di WIT (UTC+9).
    const parts = dateParts("2027-06-11T17:30:00.000Z", "Asia/Jayapura");
    expect(parts.day).toBe("12");
    expect(parts.month).toBe("Juni");
    expect(parts.weekday).toBe("Sabtu");
    expect(parts.year).toBe("2027");
  });
});

describe("initialOf", () => {
  it("mengambil huruf pertama kapital dan aman untuk nama kosong", () => {
    expect(initialOf("  rina")).toBe("R");
    expect(initialOf("")).toBe("");
  });
});

describe("firstSessionStart", () => {
  it("memilih sesi paling awal walau urutan sort_order tidak kronologis", () => {
    expect(
      firstSessionStart([
        { startsAt: "2027-06-12T05:00:00.000Z" },
        { startsAt: "2027-06-12T01:00:00.000Z" },
      ]),
    ).toBe("2027-06-12T01:00:00.000Z");
  });

  it("mengembalikan waktu mulai sesi pertama yang punya jadwal", () => {
    expect(firstSessionStart([{ startsAt: null }, { startsAt: "2027-06-12T01:00:00.000Z" }])).toBe(
      "2027-06-12T01:00:00.000Z",
    );
    expect(firstSessionStart([{ startsAt: null }])).toBeNull();
  });
});

describe("musicTrackOf", () => {
  it("hanya memakai blok musik yang terlihat", () => {
    expect(musicTrackOf([base("music", true, { trackKey: "gamelan-lembut" })])).toBe(
      "gamelan-lembut",
    );
    expect(musicTrackOf([base("music", false, { trackKey: "gamelan-lembut" })])).toBe("none");
    expect(musicTrackOf([])).toBe("none");
  });

  it("mengembalikan none untuk track custom tanpa URL dan mengekstrak musicAudioUrlOf", () => {
    const customUrl = "https://example.supabase.co/storage/v1/object/public/invitation-media/x.mp3";
    expect(musicTrackOf([base("music", true, { trackKey: "custom", customAudioUrl: "" })])).toBe(
      "none",
    );
    expect(
      musicTrackOf([base("music", true, { trackKey: "custom", customAudioUrl: customUrl })]),
    ).toBe("custom");
    expect(
      musicAudioUrlOf([base("music", true, { trackKey: "custom", customAudioUrl: customUrl })]),
    ).toBe(customUrl);
    expect(
      musicAudioUrlOf([base("music", false, { trackKey: "custom", customAudioUrl: customUrl })]),
    ).toBeUndefined();
    expect(
      musicAudioUrlOf([
        base("music", true, { trackKey: "canon-piano", customAudioUrl: customUrl }),
      ]),
    ).toBeUndefined();
  });
});

describe("orderedSections", () => {
  it("menghormati urutan editor, membuang blok tersembunyi dan blok musik", () => {
    const sections = [
      base("couple", true),
      base("hero", true),
      base("story", false),
      base("music", true, { trackKey: "none" }),
      base("schedule", true),
    ];
    expect(orderedSections(sections).map((s) => s.type)).toEqual(["couple", "hero", "schedule"]);
  });
});

describe("galleryColumns", () => {
  it("membagi foto bergantian ke dua kolom dengan nomor urut asli", () => {
    const cols = galleryColumns(["a", "b", "c", "d", "e"]);
    expect(cols).toHaveLength(2);
    expect(cols[0]!.map((i) => i.n)).toEqual([1, 3, 5]);
    expect(cols[1]!.map((i) => i.n)).toEqual([2, 4]);
    expect(cols[0]![0]!.url).toBe("a");
  });
  it("memberi bentuk yang berganti agar tidak seragam", () => {
    const shapes = galleryColumns(["a", "b", "c", "d", "e", "f"])
      .flat()
      .map((i) => i.shape);
    expect(new Set(shapes).size).toBeGreaterThan(1);
  });
});

describe("customHeroHeadline", () => {
  it("menyembunyikan headline yang mengulang nama pasangan atau prefiks Pernikahan", () => {
    expect(
      customHeroHeadline("Rina & Dimas", "Pernikahan Rina & Dimas", "Rina", "Dimas"),
    ).toBeNull();
    expect(
      customHeroHeadline("Pernikahan Rina & Dimas", "Rina & Dimas", "Rina", "Dimas"),
    ).toBeNull();
    expect(customHeroHeadline("Dimas & Rina", "Rina & Dimas", "Rina", "Dimas")).toBeNull();
    expect(customHeroHeadline("  ", "Rina & Dimas", "Rina", "Dimas")).toBeNull();
  });

  it("tetap menampilkan headline khusus dari pasangan", () => {
    expect(customHeroHeadline("Awal Babak Baru", "Pernikahan Rina & Dimas", "Rina", "Dimas")).toBe(
      "Awal Babak Baru",
    );
  });
});
