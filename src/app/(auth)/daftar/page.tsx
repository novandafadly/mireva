import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { signUp } from "@/features/auth/actions";
import { AuthFormWithCaptcha as AuthForm } from "@/features/auth/auth-form-runtime";
import { ChevronRight } from "lucide-react";
import { AuthShell, authLinkClass } from "@/features/auth/auth-shell";
import { GoogleButton } from "@/features/auth/google-button";
import { safeNextPath } from "@/lib/redirects";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.signUp");
  return { title: t("title") };
}

export default async function SignUpPage({ searchParams }: PageProps<"/daftar">) {
  const nextPath = safeNextPath((await searchParams).lanjut);
  const t = await getTranslations("auth");

  return (
    <AuthShell
      title={t("signUp.title")}
      subtitle={t("subtitle.signUp")}
      footer={
        <>
          <span className="text-muted-foreground">{t("signUp.hasAccount")}</span>
          <Link href={`/masuk?lanjut=${encodeURIComponent(nextPath)}`} className={authLinkClass}>
            {t("signUp.toSignIn")}
            <ChevronRight aria-hidden="true" className="size-4" strokeWidth={1.5} />
          </Link>
        </>
      }
    >
      <AuthForm
        action={signUp}
        fields={["fullName", "email", "newPassword"]}
        submitLabel={t("signUp.submit")}
        nextPath={nextPath}
        hint={t("signUp.passwordHint")}
      />
      <p className="text-center text-muted-foreground">{t("or")}</p>
      <GoogleButton nextPath={nextPath} />
      <p className="text-center text-xs leading-relaxed text-muted-foreground">
        Dengan membuat akun, kamu menyetujui{" "}
        <Link href="/syarat" className="font-medium text-brand-text underline underline-offset-4">
          Syarat &amp; Ketentuan
        </Link>{" "}
        dan{" "}
        <Link href="/privasi" className="font-medium text-brand-text underline underline-offset-4">
          Kebijakan Privasi
        </Link>
        .
      </p>
    </AuthShell>
  );
}
