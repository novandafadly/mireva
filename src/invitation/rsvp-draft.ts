export type RsvpAnswer = "attending" | "declined";

export type SessionDraft = {
  eventSessionId: string;
  /** `null` = belum dijawab. Tamu wajib menjawab tiap sesi yang mengundangnya. */
  status: RsvpAnswer | null;
  /** 0 = belum dipilih (atau berhalangan). */
  paxCount: number;
};

export type ExistingRsvp = { eventSessionId: string; status: RsvpAnswer; paxCount: number };

/** Draf awal: kosong untuk sesi baru, jawaban lama tetap terisi. */
export function initialDrafts(sessionIds: string[], existing: ExistingRsvp[]): SessionDraft[] {
  return sessionIds.map((eventSessionId) => {
    const found = existing.find((r) => r.eventSessionId === eventSessionId);
    if (!found) return { eventSessionId, status: null, paxCount: 0 };
    return {
      eventSessionId,
      status: found.status,
      paxCount: found.status === "declined" ? 0 : found.paxCount,
    };
  });
}

/** Kuota 1 berarti satu orang tanpa pilihan; kuota lebih besar wajib dipilih tamu. */
export function chooseAttending(draft: SessionDraft, paxQuota: number): SessionDraft {
  const paxCount = paxQuota <= 1 ? 1 : draft.status === "attending" ? draft.paxCount : 0;
  return { ...draft, status: "attending", paxCount };
}

export function chooseDeclined(draft: SessionDraft): SessionDraft {
  return { ...draft, status: "declined", paxCount: 0 };
}

export function choosePax(draft: SessionDraft, count: number, paxQuota: number): SessionDraft {
  const clamped = Math.min(Math.max(0, Math.trunc(count) || 0), Math.max(1, paxQuota));
  return { ...draft, paxCount: clamped };
}

export function draftsComplete(drafts: SessionDraft[]): boolean {
  if (drafts.length === 0) return false;
  return drafts.every(
    (d) => d.status === "declined" || (d.status === "attending" && d.paxCount >= 1),
  );
}

export function draftsToPayload(
  drafts: SessionDraft[],
): { eventSessionId: string; status: RsvpAnswer; paxCount: number }[] {
  return drafts.map((d) => {
    if (d.status === null) throw new Error("rsvp_incomplete");
    return {
      eventSessionId: d.eventSessionId,
      status: d.status,
      paxCount: d.status === "declined" ? 0 : d.paxCount,
    };
  });
}

/** Cari draf menurut id sesi, bukan urutan: urutan bergeser saat daftar sesi diperbarui. */
export function draftFor(drafts: SessionDraft[], eventSessionId: string): SessionDraft | null {
  return drafts.find((d) => d.eventSessionId === eventSessionId) ?? null;
}

/** Ubah draf satu sesi menurut id-nya; draf sesi lain tidak tersentuh. */
export function updateDraft(
  drafts: SessionDraft[],
  eventSessionId: string,
  change: (draft: SessionDraft) => SessionDraft,
): SessionDraft[] {
  return drafts.map((d) => (d.eventSessionId === eventSessionId ? change(d) : d));
}

/**
 * Selaraskan draf dengan daftar sesi terbaru: sesi yang tetap mempertahankan jawabannya,
 * sesi baru mulai kosong, sesi yang hilang dibuang.
 */
export function reconcileDrafts(drafts: SessionDraft[], sessionIds: string[]): SessionDraft[] {
  return sessionIds.map(
    (id) => draftFor(drafts, id) ?? { eventSessionId: id, status: null, paxCount: 0 },
  );
}
