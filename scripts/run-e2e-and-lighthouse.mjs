import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "@playwright/test";
import lighthouse from "lighthouse";

const ROOT = process.cwd();
const APP_PORT = Number(process.env.E2E_APP_PORT || 3100);
const MOCK_PORT = Number(process.env.E2E_MOCK_SUPABASE_PORT || 54399);
const BASE_URL = `http://127.0.0.1:${APP_PORT}`;
const SKIP_LIGHTHOUSE = process.argv.includes("--e2e-only");
const SKIP_E2E = process.argv.includes("--lighthouse-only");

function findChromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    chromium.executablePath(),
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error("Chrome/Chromium tidak ditemukan untuk menjalankan Lighthouse/Playwright.");
}

async function waitForUrl(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // tunggu server siap
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Server tidak siap di ${url} dalam ${timeoutMs}ms`);
}

function runCommand(cmd, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: "inherit", env, cwd: ROOT });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(" ")} keluar dengan kode ${code}`));
    });
  });
}

async function runSingleLighthouseAudit(chromePath, target, categories) {
  const debugPort = 9222 + Math.floor(Math.random() * 600);
  const profileDir = mkdtempSync(path.join(tmpdir(), "lh-profile-"));
  const chrome = spawn(
    chromePath,
    [
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${profileDir}`,
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
    ],
    { stdio: "ignore" },
  );

  try {
    await waitForUrl(`http://127.0.0.1:${debugPort}/json/version`, 15_000);
    const result = await lighthouse(target, {
      port: debugPort,
      output: "json",
      logLevel: "error",
      onlyCategories: categories,
      formFactor: "mobile",
      screenEmulation: {
        mobile: true,
        width: 390,
        height: 844,
        deviceScaleFactor: 2,
        disabled: false,
      },
    });
    if (!result?.lhr) throw new Error(`Lighthouse gagal menghasilkan laporan untuk ${target}`);
    return result.lhr;
  } finally {
    chrome.kill("SIGTERM");
    await new Promise((r) => setTimeout(r, 300));
    // Chrome masih menulis ke profil sesaat setelah SIGTERM; kegagalan bersih-bersih tidak boleh
    // menggagalkan audit yang sudah selesai.
    try {
      rmSync(profileDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch (error) {
      console.warn(`[lighthouse] gagal menghapus profil sementara: ${error.code ?? error.message}`);
    }
  }
}

async function runLighthouseChecks(chromePath) {
  const config = JSON.parse(readFileSync(path.join(ROOT, "lighthouserc.json"), "utf8"));
  const categories = Object.keys(config.thresholds);

  for (const relUrl of config.urls) {
    const target = `${BASE_URL}${relUrl}`;
    // Hangatkan cache remote sekali sebelum audit agar merefleksikan trafik nyata.
    await fetch(target);

    let lastFailure = null;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      const lhr = await runSingleLighthouseAudit(chromePath, target, categories);

      const summary = [];
      const failures = [];
      for (const [category, minScore] of Object.entries(config.thresholds)) {
        const score = lhr.categories[category]?.score ?? 0;
        summary.push(`${category}=${Math.round(score * 100)}`);
        if (score < minScore) {
          failures.push(`${category} ${Math.round(score * 100)} < ${Math.round(minScore * 100)}`);
        }
      }

      console.log(`[lighthouse mobile] ${relUrl} (percobaan ${attempt}): ${summary.join(", ")}`);
      if (failures.length === 0) {
        lastFailure = null;
        break;
      }
      lastFailure = `Lighthouse gagal untuk ${relUrl}: ${failures.join("; ")}`;
    }

    if (lastFailure) {
      throw new Error(lastFailure);
    }
  }
}

async function main() {
  const chromePath = findChromePath();
  const mockProc = spawn("node", ["scripts/e2e-mock-supabase.mjs"], {
    cwd: ROOT,
    stdio: "inherit",
    env: { ...process.env, E2E_MOCK_SUPABASE_PORT: String(MOCK_PORT) },
  });

  const appEnv = {
    ...process.env,
    NODE_ENV: "production",
    NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${MOCK_PORT}`,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "e2e-publishable-key",
    SUPABASE_SECRET_KEY: "e2e-secret-key",
    NEXT_PUBLIC_SITE_URL: BASE_URL,
    CHROME_PATH: chromePath,
    E2E_BASE_URL: BASE_URL,
  };

  let appProc = null;

  try {
    await waitForUrl(`http://127.0.0.1:${MOCK_PORT}/health`, 10_000);

    const nextBin = path.join(ROOT, "node_modules/.bin/next");
    appProc = spawn(nextBin, ["start", "-H", "127.0.0.1", "-p", String(APP_PORT)], {
      cwd: ROOT,
      stdio: "inherit",
      env: appEnv,
    });

    let appExited = false;
    appProc.once("exit", (code) => {
      appExited = true;
      if (code !== 0 && code !== null) {
        console.error(`[e2e] next start keluar lebih awal dengan kode ${code}`);
      }
    });

    await waitForUrl(`${BASE_URL}/api/health`, 30_000);
    if (appExited) {
      throw new Error(`Port ${APP_PORT} sedang dipakai proses lain atau server gagal menyala.`);
    }

    if (!SKIP_E2E) {
      await runCommand("pnpm", ["exec", "playwright", "test"], appEnv);
    }

    if (!SKIP_LIGHTHOUSE) {
      await runLighthouseChecks(chromePath);
    }
  } finally {
    if (appProc && !appProc.killed) appProc.kill("SIGTERM");
    if (!mockProc.killed) mockProc.kill("SIGTERM");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
