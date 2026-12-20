import { existsSync } from "node:fs";
import { defineConfig } from "@playwright/test";

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter((p): p is string => Boolean(p && existsSync(p)));

const executablePath = CHROME_CANDIDATES[0];

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://127.0.0.1:3100",
    browserName: "chromium",
    headless: true,
    launchOptions: executablePath ? { executablePath } : undefined,
    // Animasi halaman depan memudar lewat opacity. Axe membaca warna di tengah animasi,
    // jadi tes berjalan dengan gerak dikurangi supaya hasilnya stabil.
    contextOptions: { reducedMotion: "reduce" },
  },
});
