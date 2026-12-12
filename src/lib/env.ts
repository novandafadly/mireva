import { z } from "zod";

/**
 * Validasi variabel lingkungan. Kunci server tidak boleh diimpor dari kode klien:
 * hanya `publicEnv()` yang aman dipakai di browser.
 */

export const APP_ENVS = ["local", "staging", "production"] as const;
export type AppEnv = (typeof APP_ENVS)[number];

const optionalUrl = z
  .union([z.literal(""), z.url()])
  .optional()
  .transform((value) => (value ? value : undefined));

const optionalString = z
  .string()
  .optional()
  .transform((value) => (value && value.trim() !== "" ? value.trim() : undefined));

const optionalAppEnv = z
  .union([z.literal(""), z.enum(APP_ENVS)])
  .optional()
  .transform((value) => (value ? value : undefined));

const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  NEXT_PUBLIC_APP_ENV: optionalAppEnv,
  NEXT_PUBLIC_SITE_URL: optionalUrl,
  NEXT_PUBLIC_SENTRY_DSN: optionalUrl,
});

const serverSchema = publicSchema.extend({
  SUPABASE_SECRET_KEY: z.string().min(1),
  RESEND_API_KEY: optionalString,
  EMAIL_FROM: optionalString,
  CRON_SECRET: optionalString,
  ANTHROPIC_API_KEY: optionalString,
  // Pembayaran (D-035). `none` = penjualan dimatikan; `fake` hanya untuk lokal/staging.
  PAYMENT_PROVIDER: z
    .union([z.literal(""), z.enum(["none", "midtrans", "fake"])])
    .optional()
    .transform((value) => (value ? value : "none")),
  MIDTRANS_SERVER_KEY: optionalString,
  MIDTRANS_IS_PRODUCTION: z
    .union([z.literal(""), z.enum(["true", "false"])])
    .optional()
    .transform((value) => value === "true"),
  FAKE_PAYMENT_SECRET: optionalString,
});

export type PublicEnv = z.infer<typeof publicSchema>;
export type ServerEnv = z.infer<typeof serverSchema>;

type RawEnv = Record<string, string | undefined>;

function parse<T>(schema: z.ZodType<T>, raw: RawEnv): T {
  const result = schema.safeParse(raw);
  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Variabel lingkungan hilang atau tidak sah: ${names}. Lihat .env.example.`);
  }
  return result.data;
}

export function parsePublicEnv(raw: RawEnv): PublicEnv {
  return parse(publicSchema, raw);
}

export function parseServerEnv(raw: RawEnv): ServerEnv {
  return parse(serverSchema, raw);
}

/** Menentukan tag environment aplikasi (`local|staging|production`) untuk observability. */
export function resolveAppEnv(raw: RawEnv = process.env): AppEnv {
  const explicit = raw.NEXT_PUBLIC_APP_ENV?.trim();
  if (explicit === "local" || explicit === "staging" || explicit === "production") {
    return explicit;
  }
  return raw.NODE_ENV === "production" ? "production" : "local";
}

/** Nama variabel ditulis lengkap supaya Next.js bisa menyisipkannya ke bundel klien. */
export function publicEnv(): PublicEnv {
  return parsePublicEnv({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
  });
}

export function serverEnv(): ServerEnv {
  return parseServerEnv(process.env);
}
