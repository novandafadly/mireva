import type { InvitationSendGuest } from "./queries";
import { DEFAULT_WA_FOLLOWUP_TEMPLATE, type WaTemplateVars } from "./schema";

export const SEND_FILTERS = ["all", "unsent", "followup", "nophone"] as const;
export type SendFilter = (typeof SEND_FILTERS)[number];

const RESPONDED = new Set(["rsvp_attending", "rsvp_declined", "checked_in"]);

function fold(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

/** Tamu yang sudah dikirimi undangan tetapi belum menjawab RSVP, dibuka atau belum. */
function needsFollowUp(guest: InvitationSendGuest): boolean {
  return guest.sentAt !== null && !RESPONDED.has(guest.status);
}

export function filterSendGuests(
  guests: InvitationSendGuest[],
  {
    query,
    filter,
    groupId = "",
    sessionId = "",
  }: { query: string; filter: SendFilter; groupId?: string; sessionId?: string },
): InvitationSendGuest[] {
  const needle = fold(query);
  return guests.filter((guest) => {
    if (filter === "unsent" && guest.sentAt !== null) return false;
    if (filter === "followup" && !needsFollowUp(guest)) return false;
    if (filter === "nophone" && guest.phoneNormalized !== null) return false;
    if (groupId === "none" && (guest.groupId ?? null) !== null) return false;
    if (groupId && groupId !== "none" && guest.groupId !== groupId) return false;
    if (sessionId && !(guest.sessionIds ?? []).includes(sessionId)) return false;
    if (needle === "") return true;
    return fold(guest.name).includes(needle) || (guest.phoneNormalized ?? "").includes(needle);
  });
}

/** Menyiapkan variabel tambahan ({mempelai}, {sesi}, {tanggal}, {lokasi}, {kuota}) untuk pesan WhatsApp. */
export function buildGuestMessageVars(
  guest: InvitationSendGuest,
  mempelai: string = "",
): WaTemplateVars {
  return {
    mempelai,
    sesi: guest.sessionSummary ?? "",
    tanggal: guest.eventDateLabel ?? "",
    lokasi: guest.venueLabel ?? "",
    kuota: guest.paxQuota && guest.paxQuota > 0 ? `${guest.paxQuota} orang` : "",
  };
}

/** Memilih template pengingat RSVP otomatis bila filter berada pada mode tindak lanjut. */
export function resolveSendTemplate(
  filter: SendFilter,
  primaryTemplate: string,
  followupTemplate: string = DEFAULT_WA_FOLLOWUP_TEMPLATE,
): string {
  return filter === "followup" ? followupTemplate : primaryTemplate;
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
