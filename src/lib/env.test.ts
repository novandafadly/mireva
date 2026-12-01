import { describe, expect, it } from "vitest";
import { parsePublicEnv, parseServerEnv, resolveAppEnv } from "./env";

const publicEnv = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_contoh",
};

describe("parsePublicEnv", () => {
  it("menerima URL dan kunci publik Supabase", () => {
    expect(parsePublicEnv(publicEnv).NEXT_PUBLIC_SUPABASE_URL).toBe("http://127.0.0.1:54321");
  });

  it("menyebut nama variabel yang hilang", () => {
    expect(() => parsePublicEnv({})).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });

  it("menolak URL yang tidak sah", () => {
    expect(() => parsePublicEnv({ ...publicEnv, NEXT_PUBLIC_SUPABASE_URL: "bukan-url" })).toThrow(
      /NEXT_PUBLIC_SUPABASE_URL/,
    );
  });

  it("memvalidasi NEXT_PUBLIC_APP_ENV, NEXT_PUBLIC_SITE_URL, dan NEXT_PUBLIC_SENTRY_DSN bila diisi", () => {
    expect(
      parsePublicEnv({
        ...publicEnv,
        NEXT_PUBLIC_APP_ENV: "staging",
        NEXT_PUBLIC_SITE_URL: "https://staging.example.com",
        NEXT_PUBLIC_SENTRY_DSN: "https://key@sentry.example.com/1",
      }).NEXT_PUBLIC_APP_ENV,
    ).toBe("staging");

    expect(() => parsePublicEnv({ ...publicEnv, NEXT_PUBLIC_APP_ENV: "invalid" })).toThrow(
      /NEXT_PUBLIC_APP_ENV/,
    );
    expect(() => parsePublicEnv({ ...publicEnv, NEXT_PUBLIC_SITE_URL: "bukan-url" })).toThrow(
      /NEXT_PUBLIC_SITE_URL/,
    );
    expect(() => parsePublicEnv({ ...publicEnv, NEXT_PUBLIC_SENTRY_DSN: "bukan-url" })).toThrow(
      /NEXT_PUBLIC_SENTRY_DSN/,
    );
  });
});

describe("parseServerEnv", () => {
  it("mewajibkan kunci service role", () => {
    expect(() => parseServerEnv(publicEnv)).toThrow(/SUPABASE_SECRET_KEY/);
  });

  it("menerima lingkungan server lengkap termasuk variabel ops opsional", () => {
    const env = parseServerEnv({
      ...publicEnv,
      SUPABASE_SECRET_KEY: "sb_secret_contoh",
      RESEND_API_KEY: "re_test",
      EMAIL_FROM: "noreply@example.com",
      CRON_SECRET: "cron-secret-value",
    });
    expect(env.SUPABASE_SECRET_KEY).toBe("sb_secret_contoh");
    expect(env.RESEND_API_KEY).toBe("re_test");
    expect(env.CRON_SECRET).toBe("cron-secret-value");
  });
});

describe("resolveAppEnv", () => {
  it("mengutamakan NEXT_PUBLIC_APP_ENV daripada NODE_ENV", () => {
    expect(resolveAppEnv({ NEXT_PUBLIC_APP_ENV: "staging", NODE_ENV: "production" })).toBe(
      "staging",
    );
    expect(resolveAppEnv({ NODE_ENV: "production" })).toBe("production");
    expect(resolveAppEnv({ NODE_ENV: "development" })).toBe("local");
  });
});
