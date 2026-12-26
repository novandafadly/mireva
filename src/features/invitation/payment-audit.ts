/**
 * Perubahan rekening dan QRIS pada bagian amplop undangan, untuk jejak audit. Hanya jumlah dan
 * status yang dikembalikan: nomor rekening, nama pemilik, dan alamat gambar QRIS tidak pernah
 * masuk log.
 */
type EnvelopeData = {
  bankAccounts?: { bankName?: string; accountNumber?: string; accountHolder?: string }[];
  qrisImageUrl?: string;
};

export type PaymentInfoChange = {
  accountsAdded: number;
  accountsRemoved: number;
  qris: "added" | "changed" | "removed" | "unchanged";
};

function envelopeOf(sections: readonly unknown[] | null | undefined) {
  const section = (sections ?? []).find(
    (item): item is { type: "envelope"; data?: EnvelopeData } =>
      typeof item === "object" && item !== null && (item as { type?: unknown }).type === "envelope",
  );
  const accounts = (section?.data?.bankAccounts ?? []).map(
    (a) => `${a.bankName ?? ""}|${a.accountNumber ?? ""}|${a.accountHolder ?? ""}`,
  );
  return { accounts, qris: section?.data?.qrisImageUrl ?? "" };
}

function minus(source: readonly string[], other: readonly string[]): number {
  const remaining = [...other];
  let count = 0;
  for (const item of source) {
    const index = remaining.indexOf(item);
    if (index >= 0) remaining.splice(index, 1);
    else count += 1;
  }
  return count;
}

/** Null bila rekening dan QRIS tidak berubah. */
export function diffPaymentInfo(
  before: readonly unknown[] | null | undefined,
  after: readonly unknown[] | null | undefined,
): PaymentInfoChange | null {
  const prev = envelopeOf(before);
  const next = envelopeOf(after);
  const accountsAdded = minus(next.accounts, prev.accounts);
  const accountsRemoved = minus(prev.accounts, next.accounts);
  const qris: PaymentInfoChange["qris"] =
    prev.qris === next.qris
      ? "unchanged"
      : prev.qris === ""
        ? "added"
        : next.qris === ""
          ? "removed"
          : "changed";
  if (accountsAdded === 0 && accountsRemoved === 0 && qris === "unchanged") return null;
  return { accountsAdded, accountsRemoved, qris };
}
