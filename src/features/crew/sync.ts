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
 * Menggabungkan delta tamu + check-in aktif dari server ke daftar lokal.
 */
export function mergeDeltaGuests(
  current: readonly CrewCachedGuest[],
  incomingGuests: readonly CrewCachedGuest[],
  activeCheckins: readonly { guestId: string; eventSessionId: string }[],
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
  for (const checkin of activeCheckins) {
    const target = byId.get(checkin.guestId);
    if (target && !target.checkedInSessionIds.includes(checkin.eventSessionId)) {
      target.checkedInSessionIds.push(checkin.eventSessionId);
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
