/**
 * Aksi massal "Atur sesi untuk hasil saringan". Hanya menyentuh `guest_sessions` milik tamu yang
 * dikirim: tabel `guests` (termasuk `invite_token`) tidak disentuh, jadi tautan undangan tetap sama.
 * Sesi yang dibuang dihapus lebih dulu lewat filter, yang dipilih ditambah dengan abaikan duplikat,
 * sehingga tidak ada saat tamu tanpa sesi sama sekali.
 */
type Result = PromiseLike<{ error: { message: string } | null }>;

export type GuestSessionsTable = {
  delete(): {
    eq(
      column: string,
      value: string,
    ): {
      in(
        column: string,
        values: string[],
      ): { not(column: string, op: string, value: string): Result };
    };
  };
  upsert(
    rows: { wedding_id: string; guest_id: string; event_session_id: string }[],
    options: { onConflict: string; ignoreDuplicates: boolean },
  ): Result;
};

export async function applyBulkSessions(
  table: GuestSessionsTable,
  weddingId: string,
  guestIds: readonly string[],
  sessionIds: readonly string[],
): Promise<{ message: string } | null> {
  if (guestIds.length === 0 || sessionIds.length === 0) return null;

  const rows = guestIds.flatMap((guestId) =>
    sessionIds.map((sessionId) => ({
      wedding_id: weddingId,
      guest_id: guestId,
      event_session_id: sessionId,
    })),
  );
  const added = await table.upsert(rows, {
    onConflict: "guest_id,event_session_id",
    ignoreDuplicates: true,
  });
  if (added.error) return added.error;

  const removed = await table
    .delete()
    .eq("wedding_id", weddingId)
    .in("guest_id", [...guestIds])
    .not("event_session_id", "in", `(${sessionIds.join(",")})`);
  return removed.error;
}
