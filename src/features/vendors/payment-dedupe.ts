/**
 * Memilih penawaran yang sama dua kali tidak boleh menggandakan jadwal bayar. Baris baru yang
 * sudah punya padanan (jenis, nominal, dan jatuh tempo sama) pada pembayaran yang masih berlaku
 * dibuang sebelum disimpan.
 */
export type SchedulePaymentRow = {
  kind: string;
  amount: number;
  due_date: string | null;
};

export function dropExistingPayments<T extends SchedulePaymentRow>(
  rows: readonly T[],
  existing: readonly SchedulePaymentRow[],
): T[] {
  const key = (row: SchedulePaymentRow) => `${row.kind}|${row.amount}|${row.due_date ?? ""}`;
  const taken = new Set(existing.map(key));
  return rows.filter((row) => {
    const k = key(row);
    if (taken.has(k)) return false;
    taken.add(k);
    return true;
  });
}
