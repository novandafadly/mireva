export type ActiveCheckinRow = {
  guestId: string;
  eventSessionId: string;
  paxActual: number;
};

export type SessionAttendance = {
  sessionId: string;
  name: string;
  guests: number;
  pax: number;
};

export type AttendanceSummary = {
  /** Tamu unik yang sudah check-in di sesi mana pun. */
  checkedInGuests: number;
  /** Total orang unik: per tamu dipakai angka terbesar dari sesi-sesinya, bukan dijumlah ganda. */
  checkedInPax: number;
  overQuotaCount: number;
  perSession: SessionAttendance[];
};

/**
 * Ringkasan kehadiran Hari-H. Tamu yang check-in di dua sesi dihitung satu kali pada total,
 * tetapi tetap tampil di tiap sesi pada rincian per sesi.
 */
export function summarizeAttendance(
  rows: readonly ActiveCheckinRow[],
  quotaByGuest: ReadonlyMap<string, number>,
  sessions: readonly { id: string; name: string }[],
): AttendanceSummary {
  const maxPaxByGuest = new Map<string, number>();
  const overQuota = new Set<string>();
  const perSession = new Map<string, { guests: Set<string>; pax: Map<string, number> }>();

  for (const row of rows) {
    maxPaxByGuest.set(row.guestId, Math.max(maxPaxByGuest.get(row.guestId) ?? 0, row.paxActual));
    if (row.paxActual > (quotaByGuest.get(row.guestId) ?? 1)) overQuota.add(row.guestId);
    const bucket = perSession.get(row.eventSessionId) ?? {
      guests: new Set<string>(),
      pax: new Map<string, number>(),
    };
    bucket.guests.add(row.guestId);
    bucket.pax.set(row.guestId, Math.max(bucket.pax.get(row.guestId) ?? 0, row.paxActual));
    perSession.set(row.eventSessionId, bucket);
  }

  return {
    checkedInGuests: maxPaxByGuest.size,
    checkedInPax: [...maxPaxByGuest.values()].reduce((sum, pax) => sum + pax, 0),
    overQuotaCount: overQuota.size,
    perSession: sessions.map((session) => {
      const bucket = perSession.get(session.id);
      return {
        sessionId: session.id,
        name: session.name,
        guests: bucket?.guests.size ?? 0,
        pax: bucket ? [...bucket.pax.values()].reduce((sum, pax) => sum + pax, 0) : 0,
      };
    }),
  };
}
