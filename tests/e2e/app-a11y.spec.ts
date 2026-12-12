import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { E2E_WEDDING_ID, signInAsOwner } from "./session";

const BASE = `/app/w/${E2E_WEDDING_ID}`;
const PAGES = [
  "/app",
  `${BASE}/dasbor`,
  `${BASE}/undangan`,
  `${BASE}/moodboard`,
  `${BASE}/seserahan`,
  `${BASE}/seragam`,
  `${BASE}/album`,
  `${BASE}/terima-kasih`,
  `${BASE}/asisten`,
  `${BASE}/pengaturan`,
];

test.describe("Halaman /app (sesi pemilik tiruan): axe", () => {
  test.beforeEach(async ({ context, baseURL }) => {
    await signInAsOwner(context, baseURL ?? "http://127.0.0.1:3100");
  });

  for (const path of PAGES) {
    test(`${path} tidak punya pelanggaran axe serius atau kritis`, async ({ page }) => {
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
      expect(new URL(page.url()).pathname, "tidak dialihkan ke login").toBe(path);
      await expect(page.locator("h1").first()).toBeVisible();
      const results = await new AxeBuilder({ page }).analyze();
      const blocking = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      expect(
        blocking,
        blocking.map((v) => `${v.id} (${v.impact}): ${v.help} -> ${v.nodes[0]?.html}`).join("\n"),
      ).toEqual([]);
    });
  }
});
