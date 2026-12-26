import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const rateLimitMock = vi.fn();
const headersMock = vi.fn();
vi.mock("next/headers", () => ({ headers: () => headersMock() }));
vi.mock("@/lib/rate-limit", async () => {
  const actual = await vi.importActual<typeof import("@/lib/rate-limit")>("@/lib/rate-limit");
  return { ...actual, checkRateLimits: (...args: unknown[]) => rateLimitMock(...args) };
});

const auth = {
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  resend: vi.fn(),
};
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth }) }));
vi.mock("@/lib/site-url", () => ({ siteUrl: async () => "https://app.example" }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { digest: `NEXT_REDIRECT;${url}` });
  },
}));
vi.mock("./session", () => ({ requireUser: vi.fn() }));

import { requestPasswordReset, resendConfirmationEmail, signIn, signUp } from "./actions";

const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
};

describe("auth actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    headersMock.mockReturnValue(new Headers({ "x-real-ip": "203.0.113.7" }));
    rateLimitMock.mockResolvedValue({ allowed: true });
    auth.signInWithPassword.mockResolvedValue({ error: null });
    auth.signUp.mockResolvedValue({ data: { session: null }, error: null });
    auth.resetPasswordForEmail.mockResolvedValue({ error: null });
    auth.resend.mockResolvedValue({ error: null });
  });

  it("memeriksa batas laju per IP dan per pasangan email dan IP sebelum masuk", async () => {
    await expect(
      signIn({}, form({ email: "Rina@Example.com", password: "password123" })),
    ).rejects.toThrow("NEXT_REDIRECT");
    const checks = rateLimitMock.mock.calls[0]![0] as { key: string }[];
    expect(checks.map((c) => c.key)).toEqual([
      "auth:signin:ip:203.0.113.7",
      "auth:signin:email-ip:rina@example.com:203.0.113.7",
    ]);
  });

  it("menolak dengan rateLimited dan tidak memanggil Auth saat batas terlampaui", async () => {
    rateLimitMock.mockResolvedValue({ allowed: false });
    expect(await signIn({}, form({ email: "a@b.co", password: "password123" }))).toEqual({
      error: "rateLimited",
    });
    expect(
      await signUp({}, form({ fullName: "Rina", email: "a@b.co", password: "password123" })),
    ).toEqual({ error: "rateLimited" });
    expect(await requestPasswordReset({}, form({ email: "a@b.co" }))).toEqual({
      error: "rateLimited",
    });
    expect(await resendConfirmationEmail({}, form({ email: "a@b.co" }))).toEqual({
      error: "rateLimited",
    });
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
    expect(auth.signUp).not.toHaveBeenCalled();
    expect(auth.resetPasswordForEmail).not.toHaveBeenCalled();
    expect(auth.resend).not.toHaveBeenCalled();
  });

  it("tetap berjalan bila penyimpanan batas laju gagal", async () => {
    rateLimitMock.mockRejectedValue(new Error("db down"));
    expect(await requestPasswordReset({}, form({ email: "a@b.co" }))).toEqual({
      notice: "resetSent",
    });
  });

  it("tanpa token Turnstile, Auth dipanggil persis seperti sebelumnya", async () => {
    await expect(signIn({}, form({ email: "a@b.co", password: "password123" }))).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: "a@b.co",
      password: "password123",
    });
    await requestPasswordReset({}, form({ email: "a@b.co" }));
    expect(auth.resetPasswordForEmail.mock.calls[0]![1]).not.toHaveProperty("captchaToken");
  });

  it("meneruskan token Turnstile ke Auth tanpa memverifikasinya sendiri", async () => {
    const token = { "cf-turnstile-response": "tok-123" };
    await expect(
      signIn({}, form({ email: "a@b.co", password: "password123", ...token })),
    ).rejects.toThrow("NEXT_REDIRECT");
    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: "a@b.co",
      password: "password123",
      options: { captchaToken: "tok-123" },
    });
    await signUp(
      {},
      form({ fullName: "Rina", email: "a@b.co", password: "password123", ...token }),
    );
    expect(auth.signUp.mock.calls[0]![0].options.captchaToken).toBe("tok-123");
    await requestPasswordReset({}, form({ email: "a@b.co", ...token }));
    expect(auth.resetPasswordForEmail.mock.calls[0]![1].captchaToken).toBe("tok-123");
    await resendConfirmationEmail({}, form({ email: "a@b.co", ...token }));
    expect(auth.resend.mock.calls[0]![0].options.captchaToken).toBe("tok-123");
  });

  it("memetakan galat captcha dari Auth ke pesan verifikasi gagal", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: { code: "captcha_failed" } });
    expect(await signIn({}, form({ email: "a@b.co", password: "password123" }))).toEqual({
      error: "captchaFailed",
    });
    auth.resetPasswordForEmail.mockResolvedValue({ error: { code: "captcha_failed" } });
    expect(await requestPasswordReset({}, form({ email: "a@b.co" }))).toEqual({
      error: "captchaFailed",
    });
  });
});
