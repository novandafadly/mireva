import { describe, expect, it } from "vitest";
import { scrubSensitiveText, scrubSentryEvent, sentryOptions } from "./sentry-options";

describe("sentryOptions hardening", () => {
  it("mematikan PII, genAI, dan databaseQueryData secara bawaan", () => {
    expect(sentryOptions.sendDefaultPii).toBe(false);
    expect(sentryOptions.dataCollection.userInfo).toBe(false);
    expect(sentryOptions.dataCollection.cookies).toBe(false);
    expect(sentryOptions.dataCollection.httpHeaders).toBe(false);
    expect(sentryOptions.dataCollection.urlQueryParams).toBe(false);
    expect(sentryOptions.dataCollection.databaseQueryData).toBe(false);
    expect(sentryOptions.dataCollection.genAI).toEqual({ inputs: false, outputs: false });
  });

  it("menyensor token tamu, token crew, token gabung, dan Bearer header", () => {
    expect(scrubSensitiveText("https://example.id/u/rina-doni?to=secretGuest123&tab=rsvp")).toBe(
      "https://example.id/u/rina-doni?to=[REDACTED]&tab=rsvp",
    );
    expect(scrubSensitiveText("https://example.id/crew/abc123SECRETtoken/scan")).toBe(
      "https://example.id/crew/[REDACTED]/scan",
    );
    expect(scrubSensitiveText("https://example.id/gabung/inviteTokenXYZ")).toBe(
      "https://example.id/gabung/[REDACTED]",
    );
    expect(scrubSensitiveText("Authorization: Bearer super_secret_token_999")).toBe(
      "Authorization: Bearer [REDACTED]",
    );
  });

  it("membersihkan token di URL, query, breadcrumb, dan pesan error via beforeSend", () => {
    const scrubbed = scrubSentryEvent({
      message: "Gagal memuat /crew/tok_secret_123/scan?to=guest_tok_999",
      transaction: "GET /gabung/inv_secret_777",
      request: {
        url: "https://example.id/u/akad-kami?to=guest_tok_999",
        query_string: "to=guest_tok_999&foo=bar",
      },
      breadcrumbs: [
        {
          message: "fetch /api/crew/guests Bearer crew_sess_444",
          data: {
            url: "https://example.id/crew/tok_secret_123/cari",
          },
        },
      ],
      exception: {
        values: [
          {
            value: "Token ditolak untuk /u/akad?to=guest_tok_999",
          },
        ],
      },
    });

    expect(scrubbed?.message).not.toContain("tok_secret_123");
    expect(scrubbed?.message).not.toContain("guest_tok_999");
    expect(scrubbed?.transaction).toBe("GET /gabung/[REDACTED]");
    expect(scrubbed?.request?.url).toBe("https://example.id/u/akad-kami?to=[REDACTED]");
    expect(scrubbed?.request?.query_string).toBe("to=[REDACTED]&foo=bar");
    expect(scrubbed?.breadcrumbs?.[0]?.message).not.toContain("crew_sess_444");
    expect(scrubbed?.breadcrumbs?.[0]?.data?.url).toBe("https://example.id/crew/[REDACTED]/cari");
    expect(scrubbed?.exception?.values?.[0]?.value).not.toContain("guest_tok_999");
  });
});
