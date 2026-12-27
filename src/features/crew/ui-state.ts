/** Logika murni untuk layar kru: pesan masuk, status sinkron, dan pembeda tamu bernama sama. */
import type { CrewCachedGuest } from "./sync";

export type LoginErrorKey =
  "invalidPin" | "locked" | "expired" | "revoked" | "rateLimited" | "offline";

/**
 * Memetakan hasil percobaan masuk ke pesan. Hanya PIN atau tautan yang benar-benar ditolak
 * yang disebut "PIN salah"; jaringan putus dan galat server tampil sebagai "tidak tersambung"
 * supaya kru tidak mengetik ulang PIN yang sebenarnya benar.
 */
export function loginErrorKey(error: string | null | undefined): LoginErrorKey {
  switch (error) {
    case "locked":
      return "locked";
    case "expired":
      return "expired";
    case "revoked":
      return "revoked";
    case "rate_limited":
      return "rateLimited";
    case "invalid_pin":
    case "invalid_link":
      return "invalidPin";
    default:
      return "offline";
  }
}

export type SyncAttempt = "none" | "ok" | "failed";
export type SyncStatus =
  | { kind: "synced" }
  | { kind: "offline"; pending: number }
  | { kind: "failed"; pending: number }
  | { kind: "waiting"; pending: number };

/**
 * Status sinkron untuk lencana di header kru: tersinkron, luring N menunggu, atau gagal kirim
 * N menunggu. "waiting" berarti ada antrean yang belum dicoba kirim.
 */
export function syncStatus(input: {
  online: boolean;
  pending: number;
  lastAttempt: SyncAttempt;
}): SyncStatus {
  if (!input.online) return { kind: "offline", pending: input.pending };
  if (input.lastAttempt === "failed") return { kind: "failed", pending: input.pending };
  if (input.pending > 0) return { kind: "waiting", pending: input.pending };
  return { kind: "synced" };
}

export const SYNC_TIMEOUT_MS = 15_000;

/** fetch dengan batas waktu supaya sinkron tidak menggantung di sinyal lemah. */
export function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs: number = SYNC_TIMEOUT_MS,
): Promise<Response> {
  return fetch(input, { ...init, signal: AbortSignal.timeout(timeoutMs) });
}

function fold(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * Pencarian nama per kata: urutan kata bebas, tanda baca dan aksen diabaikan.
 * "budi santoso", "Santoso, Budi", dan "budi s" menemukan "Budi Santoso".
 */
export function matchesNameQuery(name: string, query: string): boolean {
  const words = fold(query).split(" ").filter(Boolean);
  if (words.length === 0) return true;
  const haystack = fold(name);
  // "S.E." menjadi "s e" setelah tanda baca dibuang; versi tanpa spasi tetap cocok dengan "se".
  const compact = haystack.replaceAll(" ", "");
  return words.every((word) => haystack.includes(word) || compact.includes(word));
}

const SIDE_LABEL: Record<CrewCachedGuest["side"], string> = {
  groom: "Pihak pria",
  bride: "Pihak wanita",
  both: "",
};

/**
 * Pembeda untuk tamu yang namanya sama dengan tamu lain: pihak, grup, atau 3 digit akhir nomor.
 * Kosong bila namanya unik, supaya daftar tidak ramai.
 */
export function disambiguation(
  guest: Pick<CrewCachedGuest, "id" | "name" | "side" | "groupName" | "phoneTail">,
  all: readonly Pick<CrewCachedGuest, "id" | "name">[],
): string {
  const key = fold(guest.name);
  const twin = all.some((other) => other.id !== guest.id && fold(other.name) === key);
  if (!twin) return "";
  return [
    SIDE_LABEL[guest.side],
    guest.groupName?.trim() ?? "",
    guest.phoneTail ? `HP ...${guest.phoneTail}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

export type FeedbackKind = "success" | "already" | "failure";

export type FeedbackProfile = {
  /** Pola getar dalam milidetik (getar, jeda, getar, ...). */
  vibrate: number[];
  /** Nada berurutan: frekuensi Hz dan durasi detik. */
  tones: { hz: number; seconds: number }[];
};

/**
 * Tiga hasil pindai harus terdengar dan terasa berbeda: berhasil satu nada tinggi pendek,
 * sudah masuk dua nada sedang, gagal satu nada rendah panjang. Kru yang melihat antrean tamu
 * tidak perlu menatap layar untuk tahu hasilnya.
 */
export function feedbackProfile(kind: FeedbackKind): FeedbackProfile {
  switch (kind) {
    case "success":
      return { vibrate: [80], tones: [{ hz: 880, seconds: 0.12 }] };
    case "already":
      return {
        vibrate: [60, 70, 60],
        tones: [
          { hz: 660, seconds: 0.1 },
          { hz: 660, seconds: 0.1 },
        ],
      };
    case "failure":
      return { vibrate: [220], tones: [{ hz: 220, seconds: 0.35 }] };
  }
}
