import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const KEYS = [
  "kertas-klasik",
  "senja-terakota",
  "minimalis-modern",
  "adat-anggun",
  "sinema-hangat",
] as const;

/** Tunggu transisi waktu selesai (animasi gulir tidak ikut), supaya axe tidak membaca warna di tengah fade. */
async function settleAnimations(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.timeline instanceof DocumentTimeline)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
}

async function expectNoSeriousA11yIssues(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const blocking = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  expect(blocking, blocking.map((v) => `${v.id} (${v.impact}): ${v.help}`).join("\n")).toEqual([]);
}

test.use({ viewport: { width: 390, height: 844 } });

for (const key of KEYS) {
  test.describe(`Template ${key}`, () => {
    const url = `/u/rina-dimas-${key}?to=demo_guest_invite_token_2026`;

    test("cover menyapa tamu, isi terkunci sampai dibuka, musik hanya dari tombol", async ({
      page,
    }) => {
      await page.goto(url);
      const cover = page.getByRole("dialog", { name: "Undangan Pernikahan" });
      await expect(cover).toBeVisible();
      await expect(cover.getByText("Tamu Demo")).toBeVisible();
      await expectNoSeriousA11yIssues(page);

      const toggle = page.getByRole("button", { name: /Putar musik|Matikan musik/ });
      await expect(toggle).toHaveAttribute("aria-pressed", "false");
      await cover.getByRole("button", { name: "Buka Undangan" }).click();
      await expect(cover).toHaveAttribute("data-open", "true");
      await expect(toggle).toHaveAttribute("aria-pressed", "true");
    });

    test("isi lengkap: hitung mundur, acara, galeri dengan lightbox, hadiah, buku tamu, RSVP", async ({
      page,
    }) => {
      await page.goto(url);
      await page.getByRole("button", { name: "Buka tanpa musik" }).click();

      await expect(page.getByRole("heading", { level: 1 })).toContainText("Rina");
      await expect(page.locator(".iv-count-num").first()).toBeVisible();
      await expect(page.getByText("Akad Nikah").first()).toBeVisible();
      await expect(page.getByRole("button", { name: "Perbesar foto 1" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Tampilkan rekening" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Berikutnya" })).toBeVisible();
      await expect(page.locator('form button[type="submit"]').first()).toBeAttached();
    });

    test("lightbox bisa dibuka, digeser dan ditutup dengan keyboard", async ({ page }) => {
      await page.goto(url);
      await page.getByRole("button", { name: "Buka tanpa musik" }).click();
      const trigger = page.getByRole("button", { name: "Perbesar foto 1" });
      await trigger.scrollIntoViewIfNeeded();
      await trigger.click();
      const dialog = page.locator("dialog.iv-lightbox");
      await expect(dialog).toBeVisible();
      await page.keyboard.press("ArrowRight");
      await expect(dialog.getByText("2 / 4")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(trigger).toBeFocused();
    });

    test("tanpa overflow horizontal di 390px, axe bersih setelah dibuka", async ({ page }) => {
      await page.goto(url);
      await page.getByRole("button", { name: "Buka tanpa musik" }).click();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      await settleAnimations(page);
      await expectNoSeriousA11yIssues(page);
    });

    test("prefers-reduced-motion mematikan transisi cover", async ({ browser }) => {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      await page.goto(url);
      await page.getByRole("button", { name: "Buka tanpa musik" }).click();
      const durations = await page.evaluate(() =>
        [...document.querySelectorAll("[data-gate-cover]")].map(
          (el) => getComputedStyle(el).transitionDuration,
        ),
      );
      for (const d of durations) expect(d.split(",").every((x) => parseFloat(x) === 0)).toBe(true);
      await context.close();
    });
  });
}
