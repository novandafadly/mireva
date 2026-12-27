/// <reference lib="webworker" />

import { defaultCache } from "@serwist/turbopack/worker";
import {
  NetworkFirst,
  NetworkOnly,
  Serwist,
  type PrecacheEntry,
  type RuntimeCaching,
  type SerwistGlobalConfig,
} from "serwist";
import {
  CREW_CACHE_NAME,
  PRIVATE_CACHE_NAMES,
  isCrewShellRequest,
  isPrivateRequest,
} from "@/lib/sw-cache-rules";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

// Aturan kita didahulukan dari `defaultCache`: rute pribadi tidak pernah masuk cache, sedangkan
// cangkang crew disimpan agar tetap terbuka tanpa sinyal.
const privateRules: RuntimeCaching[] = [
  { matcher: isPrivateRequest, handler: new NetworkOnly() },
  {
    matcher: isCrewShellRequest,
    handler: new NetworkFirst({ cacheName: CREW_CACHE_NAME, networkTimeoutSeconds: 4 }),
  },
];

// Versi lama menyimpan halaman /app dan respons API di cache bawaan. Bersihkan saat aktif.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => (PRIVATE_CACHE_NAMES as readonly string[]).includes(name))
          .map((name) => caches.delete(name)),
      );
    })(),
  );
});

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [...privateRules, ...defaultCache],
});

serwist.addEventListeners();
