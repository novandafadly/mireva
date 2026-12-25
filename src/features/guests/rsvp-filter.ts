/** Status daftar tamu yang berarti undangan sudah dikirim tetapi RSVP belum dijawab. */
const AWAITING = new Set(["sent", "opened"]);

export function isAwaitingRsvp(status: string): boolean {
  return AWAITING.has(status);
}
