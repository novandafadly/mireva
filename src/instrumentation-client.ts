import * as Sentry from "@sentry/nextjs";
import { resolveAppEnv } from "@/lib/env";
import { sentryOptions } from "@/lib/sentry-options";

if (sentryOptions.dsn) {
  Sentry.init({
    ...sentryOptions,
    environment: resolveAppEnv({
      NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV,
      NODE_ENV: process.env.NODE_ENV,
    }),
  });
}
