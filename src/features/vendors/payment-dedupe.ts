/**
 * Memilih penawaran vendor tidak boleh menggandakan jadwal bayar. Jadwal baru yang sudah punya
 * padanan (jenis, nominal, dan jatuh tempo sama) pada pembayaran yang masih berlaku dilewati.
 * Jadwal lama yang masih berstatus scheduled dan tidak ada padanannya di jadwal baru dianggap
 * milik paket sebelumnya: baru diganti setelah pengguna mengonfirmasi. Pembayaran yang sudah
 * lunas tidak pernah disentuh.
 */
export type SchedulePaymentRow = {
  kind: string;
  amount: number;
  due_date: string | null;
};

export type ExistingPayment = SchedulePaymentRow & {
  id: string;
  status: string;
};

const keyOf = (row: SchedulePaymentRow) => `${row.kind}|${row.amount}|${row.due_date ?? ""}`;

export function dropExistingPayments<T extends SchedulePaymentRow>(
  rows: readonly T[],
  existing: readonly SchedulePaymentRow[],
): T[] {
  const taken = new Set(existing.map(keyOf));
  return rows.filter((row) => {
    const k = keyOf(row);
    if (taken.has(k)) return false;
    taken.add(k);
    return true;
  });
}

export type SchedulePlan<T extends SchedulePaymentRow> = {
  toInsert: T[];
  toCancel: ExistingPayment[];
  cancelTotal: number;
};

/** `existing` berisi pembayaran vendor yang belum dibatalkan (scheduled dan paid). */
export function planVendorSchedule<T extends SchedulePaymentRow>(
  rows: readonly T[],
  existing: readonly ExistingPayment[],
): SchedulePlan<T> {
  if (rows.length === 0) return { toInsert: [], toCancel: [], cancelTotal: 0 };
  const newKeys = new Set(rows.map(keyOf));
  const toCancel = existing.filter((p) => p.status === "scheduled" && !newKeys.has(keyOf(p)));
  return {
    toInsert: dropExistingPayments(rows, existing),
    toCancel,
    cancelTotal: toCancel.reduce((sum, p) => sum + p.amount, 0),
  };
}
