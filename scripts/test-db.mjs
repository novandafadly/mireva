#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { assertLocalDbTarget } from "./test-db-guard.mjs";

const rawArgs = process.argv.slice(2);
const extraArgs = rawArgs[0] === "--" ? rawArgs.slice(1) : rawArgs;

try {
  assertLocalDbTarget(process.env, extraArgs);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}

const result = spawnSync("supabase", ["test", "db", ...extraArgs], {
  stdio: "inherit",
});

if (result.error) {
  console.error(`Gagal menjalankan supabase test db: ${result.error.message}`);
  process.exit(1);
}

process.exit(result.status ?? 1);
