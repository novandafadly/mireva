import type { PublicInvitationData } from "@/features/invitation/queries";

/**
 * Salinan undangan untuk satu tamu: hanya sesi yang mengundangnya (jadwal, hitung mundur, dan
 * kalender semuanya membaca `invitation.sessions`). Tanpa token, tanpa sesi terdaftar, atau bila
 * tidak ada id yang cocok, undangan dikembalikan apa adanya (tautan umum tidak berubah).
 */
export function invitationForGuest(
  invitation: PublicInvitationData,
  invitedSessionIds: readonly string[] | null,
): PublicInvitationData {
  if (!invitedSessionIds || invitedSessionIds.length === 0) return invitation;
  const allowed = new Set(invitedSessionIds);
  const sessions = invitation.sessions.filter((s) => allowed.has(s.id));
  if (sessions.length === 0) return invitation;
  return { ...invitation, sessions };
}
