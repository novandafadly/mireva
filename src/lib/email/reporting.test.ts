import { describe, expect, it, vi } from "vitest";
import { reportEmailSendFailure } from "./reporting";

describe("reportEmailSendFailure", () => {
  it("mencatat galat pengiriman email ke logger dan Sentry tanpa PII", () => {
    const captureException = vi.fn();
    const logError = vi.fn();
    const error = new Error("Gagal mengirim email: HTTP 502");

    reportEmailSendFailure(error, { context: "member_invite" }, { captureException, logError });

    expect(captureException).toHaveBeenCalledWith(error, {
      tags: { area: "email", context: "member_invite" },
    });
    expect(logError).toHaveBeenCalledTimes(1);
    const logged = JSON.stringify(logError.mock.calls[0]);
    expect(logged).toContain("member_invite");
    expect(logged).toContain("HTTP 502");
  });
});
