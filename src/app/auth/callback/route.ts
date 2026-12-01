import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/redirects";
import { siteUrl } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";

const OTP_TYPES: EmailOtpType[] = [
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
];

/**
 * Tujuan link dari Supabase Auth: OAuth dan PKCE (`code`) atau link email
 * (`token_hash` + `type`). Menukar keduanya dengan sesi, lalu meneruskan
 * pengguna ke `lanjut` (hanya path internal).
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const supabase = await createClient();

  let ok = false;
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  } else if (tokenHash && type && OTP_TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    ok = !error;
  }

  const target = ok ? safeNextPath(searchParams.get("lanjut")) : "/masuk?galat=tautan";
  return NextResponse.redirect(new URL(target, await siteUrl()));
}
