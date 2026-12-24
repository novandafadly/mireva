"use client";

import type { CrewCachedGuest, CrewSessionInfo, QueuedCheckinOp } from "./sync";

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

export async function saveCachedGuests(tokenKey: string, items: CrewCachedGuest[]): Promise<void> {
  await idbPut(STORE_GUESTS, { tokenKey, items });
}

export async function loadCheckinQueue(tokenKey: string): Promise<QueuedCheckinOp[]> {
  const record = await idbGet<{ tokenKey: string; items: QueuedCheckinOp[] }>(
    STORE_QUEUE,
    tokenKey,
  );
  return record?.items ?? [];
}

export async function saveCheckinQueue(tokenKey: string, items: QueuedCheckinOp[]): Promise<void> {
  await idbPut(STORE_QUEUE, { tokenKey, items });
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
