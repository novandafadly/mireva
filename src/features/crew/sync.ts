export type CrewSessionInfo = {
  tokenKey: string;
  sessionToken: string;
  deviceId: string;
  deviceName: string;
  weddingName: string;
  sessions: { id: string; name: string; kind: string }[];
  lastSyncAt: string | null;
};

export type CrewCachedGuest = {
  id: string;
  name: string;
  nameNormalized: string;
  category: "vip" | "family" | "regular";
  side: "groom" | "bride" | "both";
  paxQuota: number;
  notes: string;
  qrToken: string;
  sessionIds: string[];
  checkedInSessionIds: string[];
};

export type QueuedCheckinOp = {
  clientOpId: string;
  eventSessionId: string;
  method: "qr" | "manual" | "walk_in";
  guestId?: string;
  qrToken?: string;
  walkInName?: string;
  paxActual: number;
  checkedInAt: string;
  giftKind?: "envelope_cash" | "envelope_digital" | "gift_item";
  giftLabel?: string;
};

export type CheckinSyncItemResult = {
  clientOpId: string;
  status: "checked_in" | "idempotent" | "duplicate" | "error";
  guestId?: string;
  checkinId?: string;
  overQuota?: boolean;
  existingCheckin?: {
    checkedInAt: string;
    deviceName: string;
    paxActual: number;
  };
};

export type VoidedCheckinRef = {
  guestId: string;
  eventSessionId: string;
};

/**
 * Pencarian tamu lokal instan di browser/IndexedDB (bekerja 100% offline).
 */
export function filterLocalGuests(
  guests: readonly CrewCachedGuest[],
  query: string,
): CrewCachedGuest[] {
  const q = query.trim().toLowerCase();
  if (q === "") return guests.slice(0, 50);
  return guests.filter((g) => g.nameNormalized.includes(q)).slice(0, 50);
}

/**
 * Mengecek apakah tamu diundang pada sesi aktif.
 * Bila belum ada pemetaan sesi sama sekali pada tamu, dianggap boleh masuk (tanpa peringatan palsu).
 */
export function isInvitedToSession(
  guest: Pick<CrewCachedGuest, "sessionIds">,
  sessionId: string,
): boolean {
  if (!sessionId || guest.sessionIds.length === 0) return true;
  return guest.sessionIds.includes(sessionId);
}

/**
 * Menghitung progres kehadiran pada sesi aktif berdasarkan tamu yang diundang ke sesi tersebut.
 * Fallback ke seluruh tamu bila belum ada penetapan sesi pada daftar tamu.
 */
export function sessionProgress(
  guests: readonly CrewCachedGuest[],
  sessionId: string,
): { checkedIn: number; total: number; percent: number } {
  const checkedIn = sessionId
    ? guests.filter((g) => g.checkedInSessionIds.includes(sessionId)).length
    : 0;
  const hasAnySessionAssignment = guests.some((g) => g.sessionIds.length > 0);
  const invitedCount =
    sessionId && hasAnySessionAssignment
      ? guests.filter((g) => g.sessionIds.includes(sessionId)).length
      : guests.length;
  const total = invitedCount > 0 ? invitedCount : guests.length;
  const percent = total > 0 ? Math.min(100, Math.round((checkedIn * 100) / total)) : 0;
  return { checkedIn, total, percent };
}

/**
 * Menggabungkan delta tamu + check-in aktif + check-in yang dibatalkan (void) dari server ke daftar lokal.
 * Check-in aktif terbaru selalu menang atas catatan void lama untuk tamu & sesi yang sama.
 */
export function mergeDeltaGuests(
  current: readonly CrewCachedGuest[],
  incomingGuests: readonly CrewCachedGuest[],
  activeCheckins: readonly { guestId: string; eventSessionId: string }[],
  voidedCheckins: readonly VoidedCheckinRef[] = [],
): CrewCachedGuest[] {
  const byId = new Map<string, CrewCachedGuest>();
  for (const guest of current) {
    byId.set(guest.id, { ...guest, checkedInSessionIds: [...guest.checkedInSessionIds] });
  }
  for (const guest of incomingGuests) {
    const existing = byId.get(guest.id);
    const mergedChecked = new Set([
      ...(existing?.checkedInSessionIds ?? []),
      ...guest.checkedInSessionIds,
    ]);
    byId.set(guest.id, { ...guest, checkedInSessionIds: [...mergedChecked] });
  }
  const activeKeys = new Set<string>();
  for (const checkin of activeCheckins) {
    activeKeys.add(`${checkin.guestId}:${checkin.eventSessionId}`);
    const target = byId.get(checkin.guestId);
    if (target && !target.checkedInSessionIds.includes(checkin.eventSessionId)) {
      target.checkedInSessionIds.push(checkin.eventSessionId);
    }
  }
  for (const voided of voidedCheckins) {
    if (activeKeys.has(`${voided.guestId}:${voided.eventSessionId}`)) continue;
    const target = byId.get(voided.guestId);
    if (target) {
      target.checkedInSessionIds = target.checkedInSessionIds.filter(
        (id) => id !== voided.eventSessionId,
      );
    }
  }
  return [...byId.values()].sort((a, b) => a.nameNormalized.localeCompare(b.nameNormalized));
}

/**
 * Sinkronisasi antrean check-in offline dalam batch (maks 200/batch).
 * Operasi yang sukses (`checked_in`, `idempotent`, `duplicate`) dihapus dari antrean;
 * kegagalan jaringan mempertahankan antrean untuk dicoba lagi.
 */
export async function flushOfflineQueue(
  queue: readonly QueuedCheckinOp[],
  sendBatch: (batch: QueuedCheckinOp[]) => Promise<CheckinSyncItemResult[]>,
  batchSize = 200,
): Promise<{
  remaining: QueuedCheckinOp[];
  results: CheckinSyncItemResult[];
}> {
  if (queue.length === 0) return { remaining: [], results: [] };

  const results: CheckinSyncItemResult[] = [];
  const completedIds = new Set<string>();

  for (let offset = 0; offset < queue.length; offset += batchSize) {
    const chunk = queue.slice(offset, offset + batchSize);
    const chunkResults = await sendBatch(chunk);
    for (const item of chunkResults) {
      results.push(item);
      if (item.status !== "error") {
        completedIds.add(item.clientOpId);
      }
    }
  }

  return {
    remaining: queue.filter((op) => !completedIds.has(op.clientOpId)),
    results,
  };
}
