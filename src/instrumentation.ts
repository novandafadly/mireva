import * as Sentry from "@sentry/nextjs";
import { resolveAppEnv } from "@/lib/app-env";
import { sentryOptions } from "@/lib/sentry-options";

export function register() {
  // Tanpa DSN (pengembangan lokal, CI), Sentry tidak aktif.
  if (!sentryOptions.dsn) return;

  Sentry.init({
    ...sentryOptions,
    environment: resolveAppEnv(),
  });
}

export const onRequestError = Sentry.captureRequestError;
