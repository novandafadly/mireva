import * as Sentry from "@sentry/nextjs";

type EmailFailureMeta = {
  context: string;
};

type FailureDeps = {
  captureException?: typeof Sentry.captureException;
  logError?: (...args: unknown[]) => void;
};

/**
 * Mencatat kegagalan pengiriman email (Resend) ke log server dan Sentry tanpa
 * menyertakan PII (alamat email penerima atau token undangan).
 */
export function reportEmailSendFailure(
  error: unknown,
  meta: EmailFailureMeta,
  deps: FailureDeps = {},
): void {
  const captureException = deps.captureException ?? Sentry.captureException;
  const logError = deps.logError ?? console.error;
  const message = error instanceof Error ? error.message : String(error);

  captureException(error, {
    tags: { area: "email", context: meta.context },
  });
  logError(
    JSON.stringify({
      level: "error",
      area: "email",
      context: meta.context,
      message,
    }),
  );
}
