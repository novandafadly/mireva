"use client";

import {
  mergeQueueStates,
  type CrewCachedGuest,
  type CrewQueueState,
  type CrewSessionInfo,
} from "./sync";

const DB_NAME = "crew_pwa_v1";
const DB_VERSION = 1;
const STORE_SESSIONS = "sessions";
const STORE_GUESTS = "guests";
const STORE_QUEUE = "queue";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
        db.createObjectStore(STORE_SESSIONS, { keyPath: "tokenKey" });
      }
      if (!db.objectStoreNames.contains(STORE_GUESTS)) {
        db.createObjectStore(STORE_GUESTS, { keyPath: "tokenKey" });
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: "tokenKey" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB unavailable"));
  });
}

async function idbGet<T>(storeName: string, key: string): Promise<T | null> {
  if (typeof window === "undefined" || !window.indexedDB) return null;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut<T>(storeName: string, value: T): Promise<void> {
  if (typeof window === "undefined" || !window.indexedDB) return;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadCrewSession(tokenKey: string): Promise<CrewSessionInfo | null> {
  return idbGet<CrewSessionInfo>(STORE_SESSIONS, tokenKey);
}

export async function saveCrewSession(session: CrewSessionInfo): Promise<void> {
  await idbPut(STORE_SESSIONS, session);
}

export async function loadCachedGuests(tokenKey: string): Promise<CrewCachedGuest[]> {
  const record = await idbGet<{ tokenKey: string; items: CrewCachedGuest[] }>(
    STORE_GUESTS,
    tokenKey,
  );
  return record?.items ?? [];
}

/**
 * Baca-ubah-tulis atomik dalam satu transaksi IndexedDB. Transaksi pada store yang sama berjalan
 * berurutan, jadi dua pemindaian cepat atau dua tab tidak saling menimpa (tidak ada "last write wins"
 * dari salinan lama yang ditangkap sebelum request jaringan).
 */
async function idbUpdate<R extends { tokenKey: string }>(
  storeName: string,
  key: string,
  fallback: R,
  update: (current: R) => R,
  options: { requirePersist?: boolean } = {},
): Promise<R> {
  if (typeof window === "undefined" || !window.indexedDB) {
    // Tanpa IndexedDB tidak ada yang tersimpan; untuk antrean itu harus terlihat sebagai galat.
    if (options.requirePersist) throw new Error("storage_unavailable");
    return update(fallback);
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    let next = fallback;
    const req = store.get(key);
    req.onsuccess = () => {
      next = update((req.result as R | undefined) ?? fallback);
      store.put(next);
    };
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => resolve(next);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

type QueueRecord = { tokenKey: string } & Partial<CrewQueueState>;

function toQueueState(record: QueueRecord | null): CrewQueueState {
  return {
    items: record?.items ?? [],
    rejected: record?.rejected ?? [],
    ...(record?.weddingId ? { weddingId: record.weddingId } : {}),
  };
}

export async function loadCrewQueueState(tokenKey: string): Promise<CrewQueueState> {
  return toQueueState(await idbGet<QueueRecord>(STORE_QUEUE, tokenKey));
}

export async function updateCrewQueue(
  tokenKey: string,
  update: (current: CrewQueueState) => CrewQueueState,
): Promise<CrewQueueState> {
  const next = await idbUpdate<QueueRecord>(
    STORE_QUEUE,
    tokenKey,
    { tokenKey },
    (record) => ({ tokenKey, ...update(toQueueState(record)) }),
    { requirePersist: true },
  );
  return toQueueState(next);
}

/**
 * Membawa antrean dari tautan kru lama untuk wedding yang sama ke tautan ini (satu transaksi),
 * agar check-in yang belum terkirim tidak tertinggal saat kru masuk lewat tautan baru.
 */
export async function adoptQueuesForWedding(
  tokenKey: string,
  weddingId: string,
): Promise<CrewQueueState> {
  if (typeof window === "undefined" || !window.indexedDB) throw new Error("storage_unavailable");
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, "readwrite");
    const store = tx.objectStore(STORE_QUEUE);
    let merged: CrewQueueState = { items: [], rejected: [], weddingId };
    const req = store.getAll();
    req.onsuccess = () => {
      const records = req.result as QueueRecord[];
      const own = records.find((r) => r.tokenKey === tokenKey) ?? null;
      merged = mergeQueueStates({ ...toQueueState(own), weddingId }, merged);
      for (const record of records) {
        if (record.tokenKey === tokenKey || record.weddingId !== weddingId) continue;
        merged = mergeQueueStates(merged, toQueueState(record));
        store.delete(record.tokenKey);
      }
      store.put({ tokenKey, ...merged });
    };
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => resolve(merged);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

const SESSION_CHOICE_PREFIX = "crew_session_choice_";

/** Pilihan sesi acara per tautan kru, disimpan di perangkat (bukan di record sesi yang ikut tertimpa sinkronisasi). */
export function loadSessionChoice(tokenKey: string): string | null {
  try {
    return window.localStorage.getItem(SESSION_CHOICE_PREFIX + tokenKey);
  } catch {
    return null;
  }
}

export function saveSessionChoice(tokenKey: string, sessionId: string): void {
  try {
    window.localStorage.setItem(SESSION_CHOICE_PREFIX + tokenKey, sessionId);
  } catch {
    // Penyimpanan diblokir (mode privat): pilihan berlaku selama halaman terbuka.
  }
}

export async function updateCachedGuests(
  tokenKey: string,
  update: (current: CrewCachedGuest[]) => CrewCachedGuest[],
): Promise<CrewCachedGuest[]> {
  const next = await idbUpdate<{ tokenKey: string; items: CrewCachedGuest[] }>(
    STORE_GUESTS,
    tokenKey,
    { tokenKey, items: [] },
    (record) => ({ tokenKey, items: update(record.items ?? []) }),
  );
  return next.items;
}

export async function clearCrewSession(
  tokenKey: string,
  options: { keepQueue?: boolean } = {},
): Promise<void> {
  if (typeof window === "undefined" || !window.indexedDB) return;
  const db = await openDb();
  const stores = options.keepQueue
    ? [STORE_SESSIONS, STORE_GUESTS]
    : [STORE_SESSIONS, STORE_GUESTS, STORE_QUEUE];
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, "readwrite");
    for (const store of stores) {
      tx.objectStore(store).delete(tokenKey);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
