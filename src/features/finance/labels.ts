export const PARTY_ROLE_LABELS: Record<string, string> = {
  couple: "Pasangan",
  bride_family: "Keluarga Wanita",
  groom_family: "Keluarga Pria",
  sponsor: "Sponsor",
  other: "Lainnya",
};

export const GIFT_KIND_LABELS: Record<string, string> = {
  envelope_cash: "Amplop Tunai",
  envelope_digital: "Amplop Digital",
  gift_item: "Kado Barang",
};

export const GIFT_SOURCE_LABELS: Record<string, string> = {
  checkin: "Check-in Hari H",
  manual: "Manual",
  registry: "Wishlist Kado",
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  scheduled: "Terjadwal",
  paid: "Terbayar",
  cancelled: "Dibatalkan",
};

export function formatPartyRole(role: string): string {
  return PARTY_ROLE_LABELS[role] ?? role;
}

export function formatGiftKind(kind: string): string {
  return GIFT_KIND_LABELS[kind] ?? kind;
}

export function formatGiftSource(source: string): string {
  return GIFT_SOURCE_LABELS[source] ?? source;
}

export function formatPaymentStatus(status: string): string {
  return PAYMENT_STATUS_LABELS[status] ?? status;
}

/** Escape satu sel CSV dan netralkan prefix formula spreadsheet (=, +, -, @). */
export function csvCell(value: string | number | null | undefined): string {
  const raw = value == null ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function buildGiftsCsv(
  rows: readonly {
    label: string;
    kind: string;
    source: string;
    amount: number | null;
    guestName?: string | null;
    description?: string;
  }[],
): string {
  const header = ["Label / Pengirim", "Tamu", "Jenis", "Sumber", "Nominal (Rp)", "Catatan"].map(
    csvCell,
  );
  const lines = rows.map((row) =>
    [
      row.label || "Amplop / Kado",
      row.guestName ?? "",
      formatGiftKind(row.kind),
      formatGiftSource(row.source),
      row.amount ?? "",
      row.description ?? "",
    ]
      .map(csvCell)
      .join(","),
  );
  return `\uFEFF${[header.join(","), ...lines].join("\r\n")}`;
}
