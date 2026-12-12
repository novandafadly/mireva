import type { BrowserContext } from "@playwright/test";

/** Harus sama dengan E2E_USER_ID di scripts/e2e-mock-supabase.mjs. */
export const E2E_USER_ID = "11111111-1111-4111-8111-111111111111";
export const E2E_WEDDING_ID = "33333333-3333-4333-8333-333333333333";

function base64url(input: string): string {
  return Buffer.from(input, "utf8").toString("base64url");
}

/**
 * Menanam cookie sesi Supabase untuk pengguna uji. Tanda tangan JWT tidak diverifikasi
 * (mock auth hanya membaca `sub`), jadi ini hanya berlaku terhadap mock e2e.
 */
export async function signInAsOwner(context: BrowserContext, baseURL: string): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + 60 * 60 * 24;
  const accessToken = [
    base64url(JSON.stringify({ alg: "HS256", typ: "JWT" })),
    base64url(
      JSON.stringify({
        sub: E2E_USER_ID,
        email: "pemilik-e2e@example.com",
        role: "authenticated",
        aud: "authenticated",
        iat: now,
        exp,
      }),
    ),
    base64url("e2e-signature"),
  ].join(".");
  const session = {
    access_token: accessToken,
    refresh_token: "e2e-refresh",
    token_type: "bearer",
    expires_in: 60 * 60 * 24,
    expires_at: exp,
    user: { id: E2E_USER_ID, aud: "authenticated", email: "pemilik-e2e@example.com" },
  };
  const url = new URL(baseURL);
  await context.addCookies([
    {
      name: "sb-127-auth-token",
      value: `base64-${base64url(JSON.stringify(session))}`,
      url: url.origin,
    },
  ]);
}
