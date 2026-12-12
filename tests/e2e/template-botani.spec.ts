import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const URL_WITH_GUEST = "/u/rina-dimas-botani?to=demo_guest_invite_token_2026";

async function expectNoSeriousA11yIssues(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const blocking = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  expect(blocking, blocking.map((v) => `${v.id} (${v.impact}): ${v.help}`).join("\n")).toEqual([]);
}

test.use({ viewport: { width: 390, height: 844 } });

test.describe("Template Daun Botani (prototype): /u/rina-dimas-botani", () => {
  test("cover menyapa tamu dari ?to=, mengunci isi sampai dibuka, lalu membuka isi", async ({
    page,
  }) => {
    await page.goto(URL_WITH_GUEST);
    const cover = page.getByRole("dialog", { name: "Undangan Pernikahan" });
    await expect(cover).toBeVisible();
    await expect(cover.getByText("Tamu Demo")).toBeVisible();
    await expectNoSeriousA11yIssues(page);

    // Isi belakang cover tidak bisa difokuskan sebelum dibuka.
    await expect(page.locator("[inert] h1")).toHaveCount(1);

    await cover.getByRole("button", { name: "Buka Undangan" }).click();
    await expect(cover).toHaveAttribute("data-open", "true");
    await expect(page.locator("[inert] h1")).toHaveCount(0);
    await expect(page.locator("h1")).toContainText("Rina & Dimas");
  });

  test("tanpa ?to= cover tidak menampilkan sapaan tamu maupun form RSVP", async ({ page }) => {
    await page.goto("/u/rina-dimas-botani");
    const cover = page.getByRole("dialog", { name: "Undangan Pernikahan" });
    await expect(cover.getByText("Kepada Yth.")).toHaveCount(0);
    await cover.getByRole("button", { name: "Buka tanpa musik" }).click();
    await expect(page.locator('form button[type="submit"]')).toHaveCount(0);
  });

  test("tanda kasih tersembunyi sampai dibuka, nomor rekening bisa disalin", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(URL_WITH_GUEST);
    await page.getByRole("button", { name: "Buka tanpa musik" }).click();

    const toggle = page.getByRole("button", { name: "Tampilkan rekening" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByText("1234567890")).toBeHidden();

    await toggle.click();
    await expect(page.getByRole("button", { name: "Sembunyikan rekening" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expect(page.getByText("1234567890")).toBeVisible();

    await page.getByRole("button", { name: "Salin nomor" }).click();
    await expect(page.getByRole("status").filter({ hasText: "tersalin" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("1234567890");
  });

  test("buku tamu berhalaman: berikutnya dan sebelumnya", async ({ page }) => {
    await page.goto(URL_WITH_GUEST);
    await page.getByRole("button", { name: "Buka tanpa musik" }).click();

    const prev = page.getByRole("button", { name: "Sebelumnya" });
    const next = page.getByRole("button", { name: "Berikutnya" });
    await expect(page.getByText("Halaman 1 dari 2")).toBeVisible();
    await expect(prev).toBeDisabled();

    await next.click();
    await expect(page.getByText("Halaman 2 dari 2")).toBeVisible();
    await expect(next).toBeDisabled();
    await prev.click();
    await expect(page.getByText("Halaman 1 dari 2")).toBeVisible();
  });

  test("hitung mundur menampilkan angka nyata dari sesi acara pertama", async ({ page }) => {
    await page.goto(URL_WITH_GUEST);
    await page.getByRole("button", { name: "Buka tanpa musik" }).click();
    const group = page.getByRole("group", { name: /Hari/ });
    await expect(group.getByText("Detik")).toBeVisible();
    await expect(group.locator(".bt-count-num").first()).toHaveText(/^\d{2,}$/);
  });

  test("tanpa overflow horizontal di 390px dan axe bersih setelah dibuka", async ({ page }) => {
    await page.goto(URL_WITH_GUEST);
    await page.getByRole("button", { name: "Buka tanpa musik" }).click();
    await page.waitForTimeout(1000);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await expectNoSeriousA11yIssues(page);
  });

  test("prefers-reduced-motion mematikan gerak saat gulir dan transisi cover", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      reducedMotion: "reduce",
      viewport: { width: 390, height: 844 },
      baseURL,
    });
    const page = await context.newPage();
    await page.goto(URL_WITH_GUEST);
    const motion = await page.evaluate(() => {
      const rise = document.querySelector(".bt-rise");
      const cover = document.querySelector(".bt-cover");
      return {
        riseAnimation: rise ? getComputedStyle(rise).animationName : "missing",
        coverTransition: cover ? getComputedStyle(cover).transitionDuration : "missing",
      };
    });
    expect(motion.riseAnimation).toBe("none");
    expect(motion.coverTransition).toBe("0s");
    await context.close();
  });
});
