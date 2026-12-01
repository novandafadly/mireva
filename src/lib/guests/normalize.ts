/**
 * Normalisasi nama & nomor telepon tamu (sejajar dengan fungsi SQL
 * `private.normalize_guest_name` dan `private.normalize_guest_phone` di M-09)
 * serta ringkasan kuota tamu per pihak sesuai keputusan DG-08.
 */

export type GuestSide = "groom" | "bride" | "both";

export function normalizeGuestName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export function normalizeGuestPhone(phone: string | null | undefined): string | null {
  const raw = (phone ?? "").trim();
  if (raw === "") return null;

  const hasPlus = raw.startsWith("+");
  const digits = raw.replace(/[^0-9]/g, "");
  if (digits === "") return null;

  // Typo umum Indonesia: +6208... atau 6208... -> +628...
  if (digits.startsWith("620") && digits.length >= 10) {
    return `+62${digits.slice(3)}`;
  }

  // Format lokal 08... -> +628...
  if (!hasPlus && digits.startsWith("0")) {
    return `+62${digits.slice(1)}`;
  }

  // Format 62... tanpa '+' -> +62...
  if (digits.startsWith("62")) {
    return `+${digits}`;
  }

  // Nomor HP Indonesia yang kehilangan nol depan saat impor Excel (8xxxxxxxxx)
  if (!hasPlus && digits.startsWith("8") && digits.length >= 9 && digits.length <= 13) {
    return `+62${digits}`;
  }

  return hasPlus ? `+${digits}` : digits;
}

export type SideQuotaSummary = {
  totalRows: number;
  totalPax: number;
  groom: { rows: number; pax: number; quota: number | null; over: boolean };
  bride: { rows: number; pax: number; quota: number | null; over: boolean };
  both: { rows: number; pax: number };
};

/**
 * DG-08: kuota per pihak dihitung dari total `pax_quota`;
 * `side = 'both'` dihitung pada kelompok terpisah (tidak dibagi dua ke pria/wanita).
 */
export function summarizeSideQuotas(
  guests: readonly { side: GuestSide; paxQuota: number }[],
  quotas: { groom: number | null; bride: number | null },
): SideQuotaSummary {
  let groomRows = 0;
  let groomPax = 0;
  let brideRows = 0;
  let bridePax = 0;
  let bothRows = 0;
  let bothPax = 0;

  for (const guest of guests) {
    if (guest.side === "groom") {
      groomRows += 1;
      groomPax += guest.paxQuota;
    } else if (guest.side === "bride") {
      brideRows += 1;
      bridePax += guest.paxQuota;
    } else {
      bothRows += 1;
      bothPax += guest.paxQuota;
    }
  }

  return {
    totalRows: guests.length,
    totalPax: groomPax + bridePax + bothPax,
    groom: {
      rows: groomRows,
      pax: groomPax,
      quota: quotas.groom,
      over: quotas.groom !== null && groomPax > quotas.groom,
    },
    bride: {
      rows: brideRows,
      pax: bridePax,
      quota: quotas.bride,
      over: quotas.bride !== null && bridePax > quotas.bride,
    },
    both: {
      rows: bothRows,
      pax: bothPax,
    },
  };
}
