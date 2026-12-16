import type { InvitationSendGuest } from "./queries";

export const SEND_FILTERS = ["all", "unsent", "followup", "nophone"] as const;
export type SendFilter = (typeof SEND_FILTERS)[number];

const RESPONDED = new Set(["rsvp_attending", "rsvp_declined", "checked_in"]);

function fold(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

/** Tamu yang sudah membuka undangan tetapi belum menjawab RSVP. */
function needsFollowUp(guest: InvitationSendGuest): boolean {
  return guest.openedAt !== null && !RESPONDED.has(guest.status);
}

export function filterSendGuests(
  guests: InvitationSendGuest[],
  { query, filter }: { query: string; filter: SendFilter },
): InvitationSendGuest[] {
  const needle = fold(query);
  return guests.filter((guest) => {
    if (filter === "unsent" && guest.sentAt !== null) return false;
    if (filter === "followup" && !needsFollowUp(guest)) return false;
    if (filter === "nophone" && guest.phoneNormalized !== null) return false;
    if (needle === "") return true;
    return fold(guest.name).includes(needle) || (guest.phoneNormalized ?? "").includes(needle);
  });
}

export function summarizeSend(guests: InvitationSendGuest[]): {
  total: number;
  sent: number;
  opened: number;
  responded: number;
} {
  return {
    total: guests.length,
    sent: guests.filter((g) => g.sentAt !== null).length,
    opened: guests.filter((g) => g.openedAt !== null).length,
    responded: guests.filter((g) => RESPONDED.has(g.status)).length,
  };
}
