import { matchesNameQuery } from "./ui-state";

export type CrewSessionInfo = {
  tokenKey: string;
  sessionToken: string;
  deviceId: string;
  deviceName: string;
  weddingName: string;
  /** Dipakai untuk membawa antrean lama ke tautan baru wedding yang sama. */
  weddingId?: string;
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
  /** Jumlah hadir menurut RSVP "hadir" per sesi acara (opsional: cache lama belum memilikinya). */
  rsvpPax?: Record<string, number>;
  /** Nama grup tamu, untuk membedakan tamu bernama sama (opsional: cache lama belum memilikinya). */
  groupName?: string;
  /** 3 digit terakhir nomor HP, hanya untuk membedakan tamu bernama sama. */
  phoneTail?: string;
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
  /**
   * `error` = gagal sementara, dicoba lagi. `rejected` = ditolak permanen (mis. tamu tidak
   * ditemukan), tidak akan pernah berhasil dan harus keluar dari antrean tanpa hilang dari layar.
   */
  status: "checked_in" | "idempotent" | "duplicate" | "error" | "rejected";
  reason?: string;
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

export type RejectedCheckin = {
  op: QueuedCheckinOp;
  reason: string;
  rejectedAt: string;
};

/** Status antrean yang disimpan per perangkat: op menunggu kirim + op yang ditolak permanen. */
export type CrewQueueState = {
  items: QueuedCheckinOp[];
  rejected: RejectedCheckin[];
  /** Wedding pemilik antrean; dipakai untuk menggabungkan antrean antar tautan kru. */
  weddingId?: string;
};

/** Menggabungkan antrean tautan lama ke antrean tautan baru; op yang sama tidak digandakan. */
export function mergeQueueStates(
  current: CrewQueueState,
  incoming: CrewQueueState,
): CrewQueueState {
  const seen = new Set(current.items.map((i) => i.clientOpId));
  const items = [...current.items];
  for (const op of incoming.items) {
    if (!seen.has(op.clientOpId)) {
      seen.add(op.clientOpId);
      items.push(op);
    }
  }
  const seenRejected = new Set(current.rejected.map((r) => r.op.clientOpId));
  const rejected = [...current.rejected];
  for (const r of incoming.rejected) {
    if (!seenRejected.has(r.op.clientOpId)) {
      seenRejected.add(r.op.clientOpId);
      rejected.push(r);
    }
  }
  return { ...current, items, rejected };
}

/**
 * Sesi acara awal: pilihan tersimpan bila masih ada; satu-satunya sesi bila hanya ada satu;
 * selain itu kosong, sehingga kru wajib memilih (tidak diam-diam jatuh ke sesi pertama).
 */
export function pickInitialSessionId(
  sessions: readonly { id: string }[],
  stored: string | null,
): string {
  if (stored && sessions.some((s) => s.id === stored)) return stored;
  return sessions.length === 1 ? sessions[0]!.id : "";
}

/** Jumlah hadir awal: RSVP hadir untuk sesi itu, lalu kuota undangan, lalu 1. Batas 1 sampai 50. */
export function defaultPaxFor(guest: CrewCachedGuest | undefined, eventSessionId: string): number {
  const raw = guest?.rsvpPax?.[eventSessionId] ?? guest?.paxQuota ?? 1;
  return Math.min(50, Math.max(1, Math.trunc(raw) || 1));
}

/** Token QR tamu: base64url dari 16 byte (22 karakter), batas atas selaras skema server. */
const QR_TOKEN_PATTERN = /^[A-Za-z0-9_-]{22,64}$/;

export function isPlausibleQrToken(code: string): boolean {
  return QR_TOKEN_PATTERN.test(code);
}

export type ScanClassification =
  | { kind: "known"; guest: CrewCachedGuest }
  | { kind: "unverified"; code: string }
  | { kind: "invalid" };

/**
 * Menilai hasil pindai sebelum masuk antrean. Kode asing (QRIS, URL, teks bebas) ditolak di
 * tempat; kode berbentuk token yang belum ada di cache lokal tetap boleh diantre karena tamu
 * bisa saja ditambahkan setelah sinkronisasi terakhir.
 */
export function classifyScan(code: string, guests: readonly CrewCachedGuest[]): ScanClassification {
  const guest = guests.find((g) => g.qrToken === code);
  if (guest) return { kind: "known", guest };
  if (isPlausibleQrToken(code)) return { kind: "unverified", code };
  return { kind: "invalid" };
}

/** Alasan op tidak mungkin berhasil di server, atau null bila layak dikirim. */
export function invalidOpReason(op: QueuedCheckinOp): "invalid_qr" | "invalid_op" | null {
  if (!Number.isInteger(op.paxActual) || op.paxActual < 1 || op.paxActual > 50) return "invalid_op";
  if (op.method === "walk_in") {
    const name = op.walkInName?.trim() ?? "";
    return name.length >= 1 && name.length <= 120 ? null : "invalid_op";
  }
  if (op.guestId) return null;
  if (op.method === "qr") {
    return op.qrToken && isPlausibleQrToken(op.qrToken) ? null : "invalid_qr";
  }
  return "invalid_op";
}

/** Menambah op ke antrean; op dengan clientOpId yang sama tidak digandakan. */
export function enqueueOp(state: CrewQueueState, op: QueuedCheckinOp): CrewQueueState {
  if (state.items.some((i) => i.clientOpId === op.clientOpId)) return state;
  return { ...state, items: [...state.items, op] };
}

/**
 * Memindahkan op yang tidak mungkin berhasil ke daftar ditolak. Dipakai sebelum mengirim agar
 * antrean lama yang sudah macet (mis. berisi kode QRIS) pulih tanpa menunggu server.
 */
export function rejectInvalidOps(state: CrewQueueState, now: string): CrewQueueState {
  const items: QueuedCheckinOp[] = [];
  const rejected = [...state.rejected];
  for (const op of state.items) {
    const reason = invalidOpReason(op);
    if (reason) rejected.push({ op, reason, rejectedAt: now });
    else items.push(op);
  }
  return items.length === state.items.length ? state : { items, rejected };
}

/**
 * Menerapkan hasil server ke antrean TERBARU. Hanya op yang dikonfirmasi (atau ditolak permanen)
 * dihapus; op yang masuk selama request berjalan dan op dengan galat sementara tetap tersimpan.
 */
export function applySyncResults(
  latest: CrewQueueState,
  results: readonly CheckinSyncItemResult[],
  now: string,
): CrewQueueState {
  const settled = new Map<string, CheckinSyncItemResult>();
  for (const r of results) {
    if (r.status !== "error") settled.set(r.clientOpId, r);
  }
  if (settled.size === 0) return latest;

  const rejected = [...latest.rejected];
  const items: QueuedCheckinOp[] = [];
  for (const op of latest.items) {
    const r = settled.get(op.clientOpId);
    if (!r) {
      items.push(op);
      continue;
    }
    if (r.status === "rejected" && !rejected.some((x) => x.op.clientOpId === op.clientOpId)) {
      rejected.push({ op, reason: r.reason ?? "rejected", rejectedAt: now });
    }
  }
  return { items, rejected };
}

/** Menutup satu entri ditolak (dengan clientOpId) atau semuanya (tanpa argumen). */
export function dismissRejected(state: CrewQueueState, clientOpId?: string): CrewQueueState {
  return {
    ...state,
    rejected: clientOpId ? state.rejected.filter((r) => r.op.clientOpId !== clientOpId) : [],
  };
}

/** Menandai tamu check-in pada sesi tertentu (optimistik, idempoten). */
export function markGuestCheckedIn(
  guests: readonly CrewCachedGuest[],
  guestId: string,
  eventSessionId: string,
): CrewCachedGuest[] {
  return guests.map((g) =>
    g.id === guestId && !g.checkedInSessionIds.includes(eventSessionId)
      ? { ...g, checkedInSessionIds: [...g.checkedInSessionIds, eventSessionId] }
      : g,
  );
}

/**
 * Pencarian tamu lokal instan di browser/IndexedDB (bekerja 100% offline).
 */
export function filterLocalGuests(
  guests: readonly CrewCachedGuest[],
  query: string,
): CrewCachedGuest[] {
  if (query.trim() === "") return guests.slice(0, 50);
  return guests.filter((g) => matchesNameQuery(g.name, query)).slice(0, 50);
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
  rsvps: readonly { guestId: string; eventSessionId: string; pax: number }[] = [],
): CrewCachedGuest[] {
  const byId = new Map<string, CrewCachedGuest>();
  for (const guest of current) {
    byId.set(guest.id, {
      ...guest,
      checkedInSessionIds: [...guest.checkedInSessionIds],
      ...(guest.rsvpPax ? { rsvpPax: { ...guest.rsvpPax } } : {}),
    });
  }
  for (const guest of incomingGuests) {
    const existing = byId.get(guest.id);
    const mergedChecked = new Set([
      ...(existing?.checkedInSessionIds ?? []),
      ...guest.checkedInSessionIds,
    ]);
    byId.set(guest.id, {
      ...guest,
      checkedInSessionIds: [...mergedChecked],
      ...(existing?.rsvpPax || guest.rsvpPax
        ? { rsvpPax: { ...existing?.rsvpPax, ...guest.rsvpPax } }
        : {}),
    });
  }
  for (const rsvp of rsvps) {
    const target = byId.get(rsvp.guestId);
    if (target) target.rsvpPax = { ...target.rsvpPax, [rsvp.eventSessionId]: rsvp.pax };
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
 * Operasi yang sukses (`checked_in`, `idempotent`, `duplicate`) atau ditolak permanen (`rejected`) dihapus dari antrean;
 * kegagalan jaringan mempertahankan antrean untuk dicoba lagi.
 */
export async function flushOfflineQueue(
  queue: readonly QueuedCheckinOp[],
  sendBatch: (batch: QueuedCheckinOp[]) => Promise<CheckinSyncItemResult[]>,
  batchSize = 200,
): Promise<{
  remaining: QueuedCheckinOp[];
  results: CheckinSyncItemResult[];
  /** Galat batch pertama yang gagal; hasil batch sebelumnya tetap dikembalikan. */
  error?: unknown;
}> {
  if (queue.length === 0) return { remaining: [], results: [] };

  const results: CheckinSyncItemResult[] = [];
  const completedIds = new Set<string>();
  let error: unknown;

  for (let offset = 0; offset < queue.length; offset += batchSize) {
    const chunk = queue.slice(offset, offset + batchSize);
    try {
      const chunkResults = await sendBatch(chunk);
      for (const item of chunkResults) {
        results.push(item);
        if (item.status !== "error") {
          completedIds.add(item.clientOpId);
        }
      }
    } catch (err) {
      error = err;
      break;
    }
  }

  return {
    remaining: queue.filter((op) => !completedIds.has(op.clientOpId)),
    results,
    ...(error !== undefined ? { error } : {}),
  };
}
