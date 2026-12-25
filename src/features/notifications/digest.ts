import { dateInZone, type WeddingTimezone } from "@/lib/dates";
import { resolveChecklistRecipients } from "./helpers";

export type ReminderItem = {
  weddingId: string;
  weddingName: string;
  timezone: WeddingTimezone;
  createdAt: string;
  kind: "payment_due" | "checklist_due";
  label: string;
  /** Nominal terformat, hanya untuk pembayaran. */
  amountLabel?: string;
  dueDate: string;
  assigneeMemberId: string | null;
};

export type ReminderDigest = {
  weddingId: string;
  weddingName: string;
  userId: string;
  dedupeKey: string;
  title: string;
  body: string;
  itemCount: number;
};

const BODY_LIMIT = 1900;

/**
 * Tenggat checklist yang sudah lewat saat wedding dibuat dijepit ke hari pembuatan
 * (`onboarding/plan.ts`). Tugas seperti itu bukan tenggat nyata, jadi tidak diingatkan.
 */
export function isCreationDayTask(
  item: { dueDate: string; createdAt: string },
  timezone: WeddingTimezone,
): boolean {
  return dateInZone(new Date(item.createdAt), timezone) === item.dueDate;
}

function lineFor(item: ReminderItem, today: string): string {
  const late = item.dueDate < today ? ", terlambat" : "";
  if (item.kind === "payment_due") {
    const amount = item.amountLabel ? ` (${item.amountLabel})` : "";
    return `- Pembayaran ${item.label}${amount}, tenggat ${item.dueDate}${late}`;
  }
  return `- Tugas "${item.label}", tenggat ${item.dueDate}${late}`;
}

function composeBody(items: readonly ReminderItem[], today: string): string {
  const sorted = [...items].sort(
    (a, b) => a.dueDate.localeCompare(b.dueDate) || a.label.localeCompare(b.label),
  );
  const lines: string[] = [];
  let length = 0;
  for (const item of sorted) {
    const line = lineFor(item, today);
    // Sisakan ruang untuk baris "dan N lainnya".
    if (length + line.length + 1 > BODY_LIMIT - 40) break;
    lines.push(line);
    length += line.length + 1;
  }
  const hidden = sorted.length - lines.length;
  if (hidden > 0) lines.push(`dan ${hidden} lainnya`);
  return lines.join("\n");
}

/**
 * Satu ringkasan per orang per pernikahan per hari (zona waktu wedding). Pemilik menerima
 * semuanya; pemegang tugas yang bukan pemilik hanya menerima tugas miliknya.
 */
export function buildReminderDigests({
  items,
  ownersByWedding,
  userByMemberId,
  now,
}: {
  items: readonly ReminderItem[];
  ownersByWedding: ReadonlyMap<string, readonly string[]>;
  userByMemberId: ReadonlyMap<string, string>;
  now: Date;
}): ReminderDigest[] {
  const byRecipient = new Map<
    string,
    { weddingId: string; weddingName: string; userId: string; today: string; items: ReminderItem[] }
  >();

  for (const item of items) {
    const owners = ownersByWedding.get(item.weddingId) ?? [];
    const assigneeUserId = item.assigneeMemberId
      ? (userByMemberId.get(`${item.weddingId}:${item.assigneeMemberId}`) ?? null)
      : null;
    const recipients =
      item.kind === "checklist_due" ? resolveChecklistRecipients(owners, assigneeUserId) : owners;
    const today = dateInZone(now, item.timezone);
    for (const userId of recipients) {
      const key = `${item.weddingId}:${userId}`;
      const entry = byRecipient.get(key);
      if (entry) entry.items.push(item);
      else
        byRecipient.set(key, {
          weddingId: item.weddingId,
          weddingName: item.weddingName,
          userId,
          today,
          items: [item],
        });
    }
  }

  return [...byRecipient.values()].map((entry) => ({
    weddingId: entry.weddingId,
    weddingName: entry.weddingName,
    userId: entry.userId,
    dedupeKey: `reminder_digest:${entry.weddingId}:${entry.userId}:${entry.today}`,
    title: `Pengingat ${entry.weddingName}: ${entry.items.length} hal perlu perhatian`.slice(
      0,
      200,
    ),
    body: composeBody(entry.items, entry.today),
    itemCount: entry.items.length,
  }));
}

const RETRY_ATTEMPTS = 3;
const RETRY_DELAY_MS = 750;

/** Mengirim dengan maksimal tiga percobaan dalam satu proses (tanpa kolom percobaan di DB). */
export async function sendWithRetry(
  send: () => Promise<void>,
  options: { sleep?: (ms: number) => Promise<void> } = {},
): Promise<{ ok: true; attempts: number } | { ok: false; attempts: number; error: unknown }> {
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  let lastError: unknown;
  for (let attempt = 1; attempt <= RETRY_ATTEMPTS; attempt += 1) {
    try {
      await send();
      return { ok: true, attempts: attempt };
    } catch (error) {
      lastError = error;
      if (attempt < RETRY_ATTEMPTS) await sleep(RETRY_DELAY_MS * attempt);
    }
  }
  return { ok: false, attempts: RETRY_ATTEMPTS, error: lastError };
}
