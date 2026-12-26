import { expect, test } from "@playwright/test";
import { E2E_WEDDING_ID, signInAsOwner } from "./session";

const MOCK = "http://127.0.0.1:54399";

test.describe("Editor undangan: simpan berulang", () => {
  test.beforeEach(async ({ context, baseURL }) => {
    await signInAsOwner(context, baseURL ?? "http://127.0.0.1:3100");
  });

  test("terbitkan lalu simpan dua kali: status tetap terbit", async ({ page, request }) => {
    await page.goto(`/app/w/${E2E_WEDDING_ID}/undangan`);
    const status = page.locator("#inv-status");
    await expect(status).toBeVisible();
    await status.selectOption("published");
    // Data contoh belum lengkap: peringatan tampil dan terbit meminta konfirmasi.
    await expect(page.getByText("Sebelum diterbitkan, cek dulu:")).toBeVisible();

    const saveButton = page.getByRole("button", { name: "Simpan pengaturan undangan" }).first();
    const savesBefore = (await (await request.get(`${MOCK}/__e2e/owner-invitation`)).json()).saves;
    page.once("dialog", (dialog) => dialog.dismiss());
    await saveButton.click();
    await page.waitForTimeout(500);
    const savesAfterCancel = (await (await request.get(`${MOCK}/__e2e/owner-invitation`)).json())
      .saves;
    expect(savesAfterCancel).toBe(savesBefore);

    page.once("dialog", (dialog) => dialog.accept());
    await saveButton.click();
    await expect(
      page.getByText("Pengaturan undangan tersimpan", { exact: false }).first(),
    ).toBeVisible();
    await expect(status).toHaveValue("published");

    // Simpan kedua tanpa mengubah apa pun harus tetap mengirim status terbit.
    await saveButton.click();
    await expect
      .poll(async () => (await (await request.get(`${MOCK}/__e2e/owner-invitation`)).json()).saves)
      .toBeGreaterThanOrEqual(2);
    await expect(status).toHaveValue("published");

    const state = await (await request.get(`${MOCK}/__e2e/owner-invitation`)).json();
    expect(state.status).toBe("published");
  });

  test("galat validasi tidak mengosongkan isian yang sudah diketik", async ({ page }) => {
    await page.goto(`/app/w/${E2E_WEDDING_ID}/undangan`);
    const slug = page.locator("#inv-slug");
    await slug.fill("ab"); // di bawah minimal 3 karakter: ditolak peramban sebelum dikirim
    await page.locator("#inv-wa-template").fill("Halo {nama}");
    await page.getByRole("button", { name: "Simpan pengaturan undangan" }).first().click();
    await expect(slug).toHaveValue("ab");
    await expect(page.locator("#inv-wa-template")).toHaveValue("Halo {nama}");
  });

  test("jaringan putus saat menyimpan: isian tetap ada dan pesan tampil", async ({ page }) => {
    await page.goto(`/app/w/${E2E_WEDDING_ID}/undangan`);
    await page.waitForLoadState("networkidle");
    const template = page.locator("#inv-wa-template");
    await expect(template).toBeVisible();
    await template.fill("Halo {nama}, sampai jumpa");

    // Putuskan hanya pengiriman server action (header next-action).
    await page.route("**/*", async (route) => {
      const request = route.request();
      if (request.method() === "POST" && request.headers()["next-action"]) {
        await route.abort("internetdisconnected");
        return;
      }
      await route.continue();
    });

    await page.getByRole("button", { name: "Simpan pengaturan undangan" }).first().click();
    await expect(page.getByText("Koneksi terputus, isian masih ada").first()).toBeVisible();
    await expect(template).toHaveValue("Halo {nama}, sampai jumpa");
  });
});
