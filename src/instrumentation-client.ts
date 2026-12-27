import { resolveAppEnv } from "@/lib/app-env";
import { sentryOptions } from "@/lib/sentry-options";

// Muat SDK Sentry di browser secara dinamis agar tidak membebani bundel awal / TBT
// pada halaman publik seperti /u/[slug], dan sama sekali tidak dimuat tanpa DSN.
if (sentryOptions.dsn) {
  void import("@sentry/nextjs").then((Sentry) => {
    Sentry.init({
      ...sentryOptions,
      environment: resolveAppEnv({
        NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV,
        NODE_ENV: process.env.NODE_ENV,
      }),
    });
  });
}
