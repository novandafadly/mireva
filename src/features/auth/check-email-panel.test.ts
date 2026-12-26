import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./actions", () => ({ resendConfirmationEmail: vi.fn() }));
vi.mock("./turnstile-widget", () => ({ TurnstileWidget: () => null }));
vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values?.seconds === undefined ? key : `${key}:${values.seconds}`,
}));

import { CheckEmailPanel } from "./check-email-panel";

describe("CheckEmailPanel", () => {
  const html = renderToStaticMarkup(
    createElement(CheckEmailPanel, { email: "rina@example.test", onChangeEmail: () => {} }),
  );

  it("hitung mundur tidak berada di area live yang dibacakan tiap detik", () => {
    expect(html).toContain("resendIn:");
    expect(html).not.toContain("aria-live");
    expect(html).not.toContain('role="status"');
  });

  it("menampilkan alamat tujuan, ganti email, dan tautan masuk", () => {
    expect(html).toContain("rina@example.test");
    expect(html).toContain("changeEmail");
    expect(html).toContain('href="/masuk"');
  });
});
