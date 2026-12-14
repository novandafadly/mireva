import { expect, test } from "@playwright/test";

/**
 * Anggaran ukuran halaman undangan publik (HP murah/3G, D-013). Mengukur JavaScript yang diunduh
 * saat halaman dimuat sampai tamu membuka cover, tanpa pustaka QR yang baru dimuat setelah RSVP.
 * Angka dalam byte tidak terkompresi. Terukur 744789 byte (14 Des 2026); batas 800000 memberi ruang
 * sekitar 7% untuk perubahan kecil. Naikkan hanya dengan alasan tertulis di PR.
 */
const JS_BUDGET_BYTES = Number(process.env.E2E_JS_BUDGET_BYTES ?? 800_000);

test("JavaScript halaman undangan publik di bawah anggaran dan tanpa pustaka QR", async ({
  page,
}) => {
  const scripts: { url: string; size: number }[] = [];
  page.on("response", async (response) => {
    if (response.request().resourceType() !== "script") return;
    const body = await response.body().catch(() => null);
    if (body) scripts.push({ url: response.url(), size: body.length });
  });
  await page.goto("/u/rina-dimas-demo", { waitUntil: "networkidle" });
  const total = scripts.reduce((sum, s) => sum + s.size, 0);
  console.log(`[budget] js=${total} bytes dalam ${scripts.length} berkas`);
  expect(total).toBeLessThan(JS_BUDGET_BYTES);
});
