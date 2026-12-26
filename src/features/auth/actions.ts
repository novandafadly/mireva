"use server";

import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/redirects";
import { siteUrl } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "./session";
import { authAllowed, captchaTokenFrom } from "./guard";
import {
  authErrorKey,
  emailOnlySchema,
  newPasswordSchema,
  signInSchema,
  signUpSchema,
  type AuthErrorKey,
} from "./schema";

export type AuthFormState = {
  error?: AuthErrorKey;
  notice?: "checkEmail" | "resetSent" | "confirmResent";
};

function nextPathFrom(formData: FormData): string {
  const value = formData.get("lanjut");
  return safeNextPath(typeof value === "string" ? value : null);
}

async function callbackUrl(nextPath: string): Promise<string> {
  return `${await siteUrl()}/auth/callback?lanjut=${encodeURIComponent(nextPath)}`;
}

export async function signIn(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: "invalidInput" };
  if (!(await authAllowed("signin", parsed.data.email))) return { error: "rateLimited" };

  const captchaToken = captchaTokenFrom(formData);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    ...parsed.data,
    ...(captchaToken ? { options: { captchaToken } } : {}),
  });
  if (error) return { error: authErrorKey(error.code) };

  redirect(nextPathFrom(formData));
}

export async function signUp(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = signUpSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: "invalidInput" };

  if (!(await authAllowed("signup", parsed.data.email))) return { error: "rateLimited" };

  const nextPath = nextPathFrom(formData);
  const captchaToken = captchaTokenFrom(formData);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName },
      emailRedirectTo: await callbackUrl(nextPath),
      ...(captchaToken ? { captchaToken } : {}),
    },
  });
  if (error) return { error: authErrorKey(error.code) };

  // Tanpa sesi berarti konfirmasi email aktif: pengguna harus membuka link dulu.
  if (!data.session) return { notice: "checkEmail" };
  redirect(nextPath);
}

export async function signInWithGoogle(formData: FormData): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: await callbackUrl(nextPathFrom(formData)) },
  });
  if (error || !data.url) redirect("/masuk?galat=generic");
  redirect(data.url);
}

export async function requestPasswordReset(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = emailOnlySchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { error: "invalidInput" };

  if (!(await authAllowed("reset", parsed.data.email))) return { error: "rateLimited" };

  const captchaToken = captchaTokenFrom(formData);
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: await callbackUrl("/atur-sandi"),
    ...(captchaToken ? { captchaToken } : {}),
  });
  if (error) {
    const key = authErrorKey(error.code);
    if (key === "rateLimited" || key === "captchaFailed") return { error: key };
  }

  // Jawaban sama untuk email terdaftar maupun tidak, supaya tidak membocorkan
  // siapa yang punya akun.
  return { notice: "resetSent" };
}

export async function resendConfirmationEmail(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = emailOnlySchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { error: "invalidInput" };

  if (!(await authAllowed("resend", parsed.data.email))) return { error: "rateLimited" };

  const captchaToken = captchaTokenFrom(formData);
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: {
      emailRedirectTo: await callbackUrl(nextPathFrom(formData)),
      ...(captchaToken ? { captchaToken } : {}),
    },
  });
  if (error) {
    const key = authErrorKey(error.code);
    if (key === "rateLimited" || key === "captchaFailed") return { error: key };
  }

  // Jawaban netral agar tidak membocorkan status registrasi email.
  return { notice: "confirmResent" };
}

export async function updatePassword(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  await requireUser("/atur-sandi");
  const parsed = newPasswordSchema.safeParse({ password: formData.get("password") });
  if (!parsed.success) return { error: "weakPassword" };

  const confirm = formData.get("confirmPassword");
  if (typeof confirm === "string" && confirm.length > 0 && confirm !== parsed.data.password) {
    return { error: "passwordMismatch" };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: authErrorKey(error.code) };

  redirect("/app");
}

export async function signOut(formData?: FormData): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const rawNext = formData?.get("lanjut");
  const nextPath = typeof rawNext === "string" ? safeNextPath(rawNext) : null;
  if (nextPath && nextPath !== "/app") {
    redirect(`/masuk?lanjut=${encodeURIComponent(nextPath)}`);
  }
  redirect("/masuk");
}
