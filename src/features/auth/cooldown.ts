/** Jeda kirim ulang email konfirmasi, dalam detik. */
export const RESEND_COOLDOWN_SECONDS = 60;

/** Sisa detik jeda sejak `sentAt` (ms); 0 berarti boleh kirim ulang. */
export function cooldownRemaining(
  sentAt: number,
  now: number,
  seconds: number = RESEND_COOLDOWN_SECONDS,
): number {
  const left = Math.ceil((sentAt + seconds * 1000 - now) / 1000);
  return Math.max(0, Math.min(seconds, left));
}
