import { describe, expect, it } from "vitest";
import {
  chooseAttending,
  chooseDeclined,
  choosePax,
  draftFor,
  draftsComplete,
  draftsToPayload,
  initialDrafts,
  reconcileDrafts,
  updateDraft,
  type SessionDraft,
} from "./rsvp-draft";

describe("initialDrafts", () => {
  it("mulai tanpa pilihan untuk sesi yang belum dijawab", () => {
    const drafts = initialDrafts(["s1", "s2"], []);
    expect(drafts).toEqual([
      { eventSessionId: "s1", status: null, paxCount: 0 },
      { eventSessionId: "s2", status: null, paxCount: 0 },
    ]);
  });

  it("jawaban lama tetap terisi", () => {
    const drafts = initialDrafts(
      ["s1", "s2"],
      [
        { eventSessionId: "s1", status: "attending", paxCount: 3 },
        { eventSessionId: "s2", status: "declined", paxCount: 0 },
      ],
    );
    expect(drafts[0]).toEqual({ eventSessionId: "s1", status: "attending", paxCount: 3 });
    expect(drafts[1]).toEqual({ eventSessionId: "s2", status: "declined", paxCount: 0 });
  });
});

describe("pilihan dan kelengkapan", () => {
  const blank = { eventSessionId: "s1", status: null, paxCount: 0 } as const;

  it("kuota 1: memilih hadir langsung berarti 1 orang", () => {
    expect(chooseAttending({ ...blank }, 1)).toMatchObject({ status: "attending", paxCount: 1 });
  });

  it("kuota lebih dari 1: jumlah orang harus dipilih sendiri", () => {
    const attending = chooseAttending({ ...blank }, 4);
    expect(attending).toMatchObject({ status: "attending", paxCount: 0 });
    expect(draftsComplete([attending])).toBe(false);
    expect(draftsComplete([choosePax(attending, 2, 4)])).toBe(true);
  });

  it("berubah dari berhalangan ke hadir tidak membawa jumlah lama", () => {
    const declined = chooseDeclined({ eventSessionId: "s1", status: "attending", paxCount: 3 });
    expect(declined).toMatchObject({ status: "declined", paxCount: 0 });
    expect(chooseAttending(declined, 4).paxCount).toBe(0);
  });

  it("hadir dengan jawaban lama mempertahankan jumlahnya", () => {
    const existing = { eventSessionId: "s1", status: "attending", paxCount: 3 } as const;
    expect(chooseAttending(existing, 4).paxCount).toBe(3);
  });

  it("tidak lengkap bila ada sesi belum dijawab", () => {
    expect(draftsComplete([blank])).toBe(false);
    expect(draftsComplete([])).toBe(false);
    expect(draftsComplete([chooseDeclined(blank)])).toBe(true);
  });

  it("jumlah orang dibatasi ke kuota", () => {
    expect(
      choosePax({ eventSessionId: "s1", status: "attending", paxCount: 0 }, 9, 4).paxCount,
    ).toBe(4);
  });
});

describe("draftsToPayload", () => {
  it("berhalangan dikirim dengan 0 orang", () => {
    expect(
      draftsToPayload([
        { eventSessionId: "s1", status: "declined", paxCount: 0 },
        { eventSessionId: "s2", status: "attending", paxCount: 2 },
      ]),
    ).toEqual([
      { eventSessionId: "s1", status: "declined", paxCount: 0 },
      { eventSessionId: "s2", status: "attending", paxCount: 2 },
    ]);
  });

  it("menolak draf yang belum dijawab", () => {
    expect(() => draftsToPayload([{ eventSessionId: "s1", status: null, paxCount: 0 }])).toThrow();
  });
});

describe("draf per id sesi", () => {
  const drafts: SessionDraft[] = [
    { eventSessionId: "akad", status: "attending", paxCount: 2 },
    { eventSessionId: "resepsi", status: null, paxCount: 0 },
  ];

  it("mengubah hanya sesi bernama, walau urutan daftar berubah", () => {
    const reordered = [drafts[1]!, drafts[0]!];
    const next = updateDraft(reordered, "akad", (d) => ({ ...d, paxCount: 1 }));
    expect(draftFor(next, "akad")?.paxCount).toBe(1);
    expect(draftFor(next, "resepsi")).toEqual(drafts[1]);
  });

  it("menyelaraskan daftar sesi baru tanpa menggeser jawaban lama", () => {
    const next = reconcileDrafts(drafts, ["siraman", "akad"]);
    expect(next).toEqual([
      { eventSessionId: "siraman", status: null, paxCount: 0 },
      { eventSessionId: "akad", status: "attending", paxCount: 2 },
    ]);
  });
});
