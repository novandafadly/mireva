import type { ErrorEvent } from "@sentry/nextjs";

const TOKEN_PATTERNS: Array<[RegExp, string]> = [
  [/([?&]to=)[^&#\s]+/gi, "$1[REDACTED]"],
  [/(\bto=)[^&#\s]+/gi, "$1[REDACTED]"],
  [/(\/crew\/)[^/?#\s]+/gi, "$1[REDACTED]"],
  [/(\/gabung\/)[^/?#\s]+/gi, "$1[REDACTED]"],
  [/(\bBearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]"],
  [/([?&](?:token|access_token|code|pin)=)[^&#\s]+/gi, "$1[REDACTED]"],
];

export function scrubSensitiveText(value: string): string {
  let result = value;
  for (const [pattern, replacement] of TOKEN_PATTERNS) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

type ScrubbableEvent = {
  message?: string;
  transaction?: string;
  request?: {
    url?: string;
    query_string?: string | Record<string, unknown> | Array<[string, string]>;
  };
  breadcrumbs?: Array<{
    message?: string;
    data?: Record<string, unknown>;
  }>;
  exception?: {
    values?: Array<{
      value?: string;
    }>;
  };
};

/**
 * Menghapus token sensitif (`?to=`, `/crew/<token>`, `/gabung/<token>`, `Bearer`)
 * sebelum event dikirim ke Sentry (Vol. 02 §5).
 */
export function scrubSentryEvent<T extends ScrubbableEvent>(event: T): T {
  if (typeof event.message === "string") {
    event.message = scrubSensitiveText(event.message);
  }
  if (typeof event.transaction === "string") {
    event.transaction = scrubSensitiveText(event.transaction);
  }
  if (event.request) {
    if (typeof event.request.url === "string") {
      event.request.url = scrubSensitiveText(event.request.url);
    }
    if (typeof event.request.query_string === "string") {
      event.request.query_string = scrubSensitiveText(event.request.query_string);
    }
  }
  if (Array.isArray(event.breadcrumbs)) {
    for (const crumb of event.breadcrumbs) {
      if (typeof crumb.message === "string") {
        crumb.message = scrubSensitiveText(crumb.message);
      }
      if (crumb.data) {
        for (const [key, value] of Object.entries(crumb.data)) {
          if (typeof value === "string") {
            crumb.data[key] = scrubSensitiveText(value);
          }
        }
      }
    }
  }
  if (Array.isArray(event.exception?.values)) {
    for (const item of event.exception.values) {
      if (typeof item.value === "string") {
        item.value = scrubSensitiveText(item.value);
      }
    }
  }
  return event;
}

/**
 * Opsi Sentry bersama untuk server dan browser.
 *
 * Bawaan SDK mengumpulkan cookie, header, body, query string, data AI, dan parameter
 * kueri DB. Di produk ini semuanya dimatikan demi minimisasi data UU PDP (Vol. 02 §5),
 * dan `beforeSend` menyensor token yang mungkin muncul di path/pesan galat.
 */
export const sentryOptions = {
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: 0.1,
  sendDefaultPii: false,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    genAI: {
      inputs: false,
      outputs: false,
    },
    databaseQueryData: false,
  },
  beforeSend(event: ErrorEvent): ErrorEvent {
    return scrubSentryEvent(event);
  },
};
