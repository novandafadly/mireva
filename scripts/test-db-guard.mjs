/**
 * Guard keamanan untuk `pnpm test:db`:
 * `supabase/tests/000_setup.test.sql` membuat skema `tests` dengan fungsi
 * SECURITY DEFINER yang bisa membuat user dan mengganti role. Karena itu
 * `test:db` DILARANG keras dijalankan terhadap database non-lokal / produksi.
 */

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

const GUARDED_ENV_KEYS = [
  "SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_DB_URL",
  "DATABASE_URL",
];

/**
 * Mengembalikan true hanya bila URL sah dan host-nya merupakan loopback lokal.
 * @param {string} raw
 * @returns {boolean}
 */
export function isLocalHostUrl(raw) {
  if (typeof raw !== "string" || raw.trim() === "") return false;
  try {
    const parsed = new URL(raw.trim());
    return LOCAL_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Menolak eksekusi bila ada variabel lingkungan atau argumen CLI yang
 * mengarah ke instance non-lokal / produksi.
 * @param {Record<string, string | undefined>} [env]
 * @param {string[]} [args]
 */
export function assertLocalDbTarget(env = process.env, args = []) {
  for (const key of GUARDED_ENV_KEYS) {
    const value = env[key];
    if (typeof value === "string" && value.trim() !== "" && !isLocalHostUrl(value)) {
      throw new Error(
        `Ditolak: ${key} menunjuk ke host non-lokal. pnpm test:db hanya boleh jalan di Postgres lokal/CI.`,
      );
    }
  }

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--linked") {
      throw new Error(
        "Ditolak: flag --linked dilarang pada pnpm test:db (tidak boleh menyentuh database remote/produksi).",
      );
    }
    if (arg === "--db-url" || arg === "--remote") {
      const target = args[i + 1] ?? "";
      if (!isLocalHostUrl(target)) {
        throw new Error(
          `Ditolak: ${arg} menunjuk ke host non-lokal. pnpm test:db hanya boleh jalan di Postgres lokal/CI.`,
        );
      }
      i += 1;
      continue;
    }
    if (arg.startsWith("--db-url=") || arg.startsWith("--remote=")) {
      const flagName = arg.startsWith("--remote=") ? "--remote" : "--db-url";
      const target = arg.slice(flagName.length + 1);
      if (!isLocalHostUrl(target)) {
        throw new Error(
          `Ditolak: ${flagName} menunjuk ke host non-lokal. pnpm test:db hanya boleh jalan di Postgres lokal/CI.`,
        );
      }
    }
  }
}
