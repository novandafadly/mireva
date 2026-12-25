import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function expectNoSeriousA11yIssues(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  const blocking = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  expect(blocking, blocking.map((v) => `${v.id} (${v.impact}): ${v.help}`).join("\n")).toEqual([]);
}

test.describe("Alur 1: Landing, Legal UU PDP, Onboarding & Header Keamanan", () => {
  test("beranda, /privasi, /syarat, /daftar, dan redirect /app lulus header keamanan & axe-core", async ({
    page,
    request,
  }) => {
    // Halaman depan memudar lewat opacity. Axe membaca warna di tengah animasi, jadi
    // pemeriksaan ini berjalan dengan gerak dikurangi supaya hasilnya stabil.
    await page.emulateMedia({ reducedMotion: "reduce" });
    const homeRes = await page.goto("/");
    expect(homeRes?.status()).toBe(200);

    const headers = homeRes?.headers() ?? {};
    expect(headers["strict-transport-security"]).toContain("max-age=31536000");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["content-security-policy-report-only"]).toContain("default-src 'self'");
    expect(headers["permissions-policy"]).toContain("camera=()");

    await expect(page.locator("h1")).toBeVisible();
    await expectNoSeriousA11yIssues(page);

    await page.goto("/privasi");
    await expect(page.locator("h1")).toContainText(/Privasi/i);
    await expectNoSeriousA11yIssues(page);

    await page.goto("/syarat");
    await expect(page.locator("h1")).toContainText(/Syarat/i);
    await expectNoSeriousA11yIssues(page);

    await page.goto("/daftar");
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator('input[name="email"]')).toBeVisible();
    await expect(page.locator('input[name="password"]')).toBeVisible();
    await expectNoSeriousA11yIssues(page);

    // /app tanpa sesi harus redirect ke /masuk dan menandai noindex, nofollow
    const appRes = await request.get("/app", { maxRedirects: 0 });
    expect([302, 303, 307]).toContain(appRes.status());
    expect(appRes.headers()["location"]).toContain("/masuk");
    expect(appRes.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  });
});

test.describe("Alur 2: Undangan Publik & RSVP Tamu (/u/[slug])", () => {
  test("undangan publik tanpa ?to= tidak menampilkan form RSVP dan menjaga privasi header", async ({
    page,
  }) => {
    const res = await page.goto("/u/rina-dimas-demo");
    expect(res?.status()).toBe(200);
    expect(res?.headers()["referrer-policy"]).toBe("no-referrer");
    expect(res?.headers()["x-robots-tag"]).toBe("noindex, nofollow");

    await page.getByRole("button", { name: "Buka Undangan" }).click();
    await expect(page.locator("h1")).toContainText("Rina & Dimas");
    await expect(page.locator('button[type="submit"]')).toHaveCount(0);
    await expect(page.getByText("Minta tautan personal kepada pengundang")).toBeVisible();
    await expectNoSeriousA11yIssues(page);
  });

  test("tamu mendapat tautan kalender, wishlist, dan album; berkas .ics valid", async ({
    page,
    request,
  }) => {
    await page.goto("/u/rina-dimas-demo?to=demo_guest_invite_token_2026");
    await page.getByRole("button", { name: "Buka Undangan" }).click();

    const nav = page.getByRole("navigation", { name: "Tautan untuk tamu" });
    await expect(nav.getByRole("link", { name: "Google Kalender" })).toHaveCount(2);
    await expect(nav.getByRole("link", { name: "Wishlist kado" })).toHaveAttribute(
      "href",
      /\/u\/rina-dimas-demo\/kado\?to=demo_guest_invite_token_2026$/,
    );
    await expect(nav.getByRole("link", { name: "Album pernikahan" })).toHaveAttribute(
      "href",
      /\/u\/rina-dimas-demo\/album\?to=demo_guest_invite_token_2026$/,
    );

    const href = await nav
      .getByRole("link", { name: "Unduh berkas .ics" })
      .first()
      .getAttribute("href");
    const res = await request.get(href!);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/calendar");
    const body = await res.text();
    expect(body).toContain("BEGIN:VEVENT");
    expect(body).toContain("DTSTART:20270612T010000Z");

    const missing = await request.get("/u/rina-dimas-demo/kalender?sesi=tidak-ada");
    expect(missing.status()).toBe(404);
  });

  test("tautan personal tidak valid menampilkan pesan, bukan form RSVP", async ({ page }) => {
    await page.goto("/u/rina-dimas-demo?to=token_salah_123456789012345");
    await page.getByRole("button", { name: "Buka Undangan" }).click();
    await expect(page.getByText("Tautan personal ini tidak dikenali")).toBeVisible();
    await expect(page.locator('form button[type="submit"]')).toHaveCount(0);
  });

  test("tamu dengan ?to= mengirim RSVP dan menerima QR check-in", async ({ page, request }) => {
    await page.goto("/u/rina-dimas-demo?to=demo_guest_invite_token_2026");
    await page.getByRole("button", { name: "Buka Undangan" }).click();
    await expect(page.getByRole("heading", { name: "Tamu Demo" })).toBeVisible();

    const submitButton = page.locator('form button[type="submit"]');
    await expect(submitButton).toBeVisible();

    // Tidak ada jawaban bawaan: kirim tanpa memilih ditolak di klien.
    await expect(page.getByRole("radio", { name: "Hadir" }).first()).not.toBeChecked();
    await submitButton.click();
    await expect(page.getByText("Jawab dulu untuk setiap acara")).toBeVisible();

    for (const radio of await page.getByRole("radio", { name: "Hadir" }).all()) {
      await radio.check();
    }
    for (const select of await page.locator("form select").all()) {
      await select.selectOption("2");
    }
    await submitButton.click();

    await expect(page.getByText("Tautan ini khusus untuk Tamu Demo")).toBeVisible();
    // QR tidak tampil sebelum tamu mengonfirmasi namanya.
    await expect(page.locator('img[src^="data:image/png"]')).toHaveCount(0);
    await page.getByRole("button", { name: /Ya, saya Tamu Demo/ }).click();
    await expect(page.locator('img[src^="data:image/png"]')).toBeVisible();
    const download = page.getByRole("link", { name: "Unduh QR" });
    await expect(download).toHaveAttribute("download", "qr-checkin.png");
    await expect(page.getByText(/tangkap layar/i)).toBeVisible();
    await expectNoSeriousA11yIssues(page);

    // Payload tidak valid ditolak 400 + Cache-Control: no-store
    const badRsvp = await request.post("/api/public/rsvp", {
      data: { token: "short", responses: [] },
    });
    expect(badRsvp.status()).toBe(400);
    expect(badRsvp.headers()["cache-control"]).toContain("no-store");
  });
});

test.describe("Alur 3: Check-in Crew PWA & Mode Gladi", () => {
  test("mode gladi 100% lokal tanpa panggilan server dan mengizinkan kamera hanya di /crew/*", async ({
    page,
  }) => {
    const crewApiCalls: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/api/crew/")) {
        crewApiCalls.push(req.url());
      }
    });

    const gladiRes = await page.goto("/crew/demo-crew-token-123456789012/gladi");
    expect(gladiRes?.status()).toBe(200);
    expect(gladiRes?.headers()["permissions-policy"]).toContain("camera=(self)");
    expect(gladiRes?.headers()["x-robots-tag"]).toBe("noindex, nofollow");

    await expect(page.getByText("Budi Pratama (Latihan)")).toBeVisible();
    const firstBtn = page.locator("ul li button").first();
    const initialLabel = (await firstBtn.textContent())?.trim();
    await firstBtn.click();
    await expect(firstBtn).not.toHaveText(initialLabel ?? "");
    expect(crewApiCalls).toEqual([]);
    await expectNoSeriousA11yIssues(page);

    // Halaman utama crew menampilkan gerbang PIN & nama perangkat
    await page.goto("/crew/demo-crew-token-123456789012");
    await expect(page.locator("#crew-device-name")).toBeVisible();
    await expect(page.locator("#crew-pin")).toBeVisible();
    await expectNoSeriousA11yIssues(page);
  });
});

test.describe("Alur 4: Album tamu publik (/u/[slug]/album)", () => {
  test("halaman album lulus axe, persetujuan tidak tercentang bawaan, dan unggah terkunci sampai setuju", async ({
    page,
  }) => {
    const res = await page.goto("/u/rina-dimas-demo/album");
    expect(res?.status()).toBe(200);
    expect(res?.headers()["x-robots-tag"]).toContain("noindex");

    await expect(page.locator("h1")).toContainText("Rina & Dimas");
    const consent = page.locator('input[type="checkbox"]');
    await expect(consent).not.toBeChecked();
    await expect(page.locator('form button[type="submit"]')).toBeDisabled();

    await consent.check();
    await expect(page.locator('form button[type="submit"]')).toBeEnabled();
    await expectNoSeriousA11yIssues(page);
  });

  test("slug yang tidak ada tidak menampilkan form unggah", async ({ page }) => {
    // Streaming (PPR) sudah mengirim status 200 sebelum notFound(), jadi yang dicek adalah isinya.
    await page.goto("/u/tidak-ada-slug/album");
    await expect(page.locator('input[type="file"]')).toHaveCount(0);
    await expect(page.locator('input[type="checkbox"]')).toHaveCount(0);
  });
});

test("undangan publik punya metadata Open Graph dan gambar pratinjau", async ({
  page,
  request,
}) => {
  await page.goto("/u/rina-dimas-demo");
  const title = await page.locator('meta[property="og:title"]').getAttribute("content");
  expect(title).toContain("Undangan Pernikahan");
  const image = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(image).toBeTruthy();
  const response = await request.get(new URL(image!).pathname);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("image/png");
});
