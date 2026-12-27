import { expect, test, type Page } from "@playwright/test";
import { E2E_WEDDING_ID, signInAsOwner } from "./session";

const CREW_TOKEN = "TOKEN-UJI-CREW-0123456789";
const PRIVATE_PATH = /^\/(app|api|auth|gabung|masuk|daftar|lupa-sandi|atur-sandi)(\/|$)/;

async function waitForServiceWorker(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // Muat ulang agar halaman dikendalikan service worker (clientsClaim) sebelum diuji.
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
}

/** Semua path yang tersimpan di cache peramban mana pun, tanpa query. */
async function cachedPaths(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const paths: string[] = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) paths.push(new URL(request.url).pathname);
    }
    return paths;
  });
}

test.describe("Cache pribadi dan mode crew luring", () => {
  test("halaman /app dan API tidak pernah masuk cache", async ({ page, context, baseURL }) => {
    await signInAsOwner(context, baseURL ?? "http://127.0.0.1:3100");
    await page.goto("/");
    await waitForServiceWorker(page);

    for (const path of ["/app", `/app/w/${E2E_WEDDING_ID}/dasbor`, "/masuk"]) {
      // Respons bisa dilayani service worker, sehingga goto kadang tidak mengembalikan objek respons.
      await page.goto(path);
      await expect(page.locator("h1").first()).toBeVisible();
    }
    // Beri waktu cache menulis (NetworkFirst menulis setelah respons selesai).
    await page.waitForTimeout(1500);

    const leaked = (await cachedPaths(page)).filter((p) => PRIVATE_PATH.test(p));
    expect(leaked, "tidak ada halaman pribadi di cache").toEqual([]);
  });

  test("cangkang crew terbuka luring setelah dipanaskan", async ({ page, context }) => {
    await page.goto(`/crew/${CREW_TOKEN}`);
    await waitForServiceWorker(page);

    // Pemanasan berjalan saat halaman crew terbuka dan masih ada sinyal.
    await expect
      .poll(async () => (await cachedPaths(page)).filter((p) => p.startsWith("/crew/")).length, {
        timeout: 15_000,
      })
      .toBeGreaterThanOrEqual(4);

    await context.setOffline(true);
    try {
      for (const sub of ["", "/scan", "/cari", "/tamu-baru"]) {
        await page.goto(`/crew/${CREW_TOKEN}${sub}`);
        await expect(page).toHaveTitle(/Mode Crew/);
      }
    } finally {
      await context.setOffline(false);
    }
  });
});
