import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requestPasswordReset } from "@/features/auth/actions";
import { AuthFormWithCaptcha as AuthForm } from "@/features/auth/auth-form-runtime";
import { AuthShell, authLinkClass } from "@/features/auth/auth-shell";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.forgot");
  return { title: t("title") };
}

export default async function ForgotPasswordPage() {
  const t = await getTranslations("auth");
  return (
    <AuthShell
      title={t("forgot.title")}
      footer={
        <Link href="/masuk" className={authLinkClass}>
          {t("forgot.toSignIn")}
        </Link>
      }
    >
      <p className="text-muted-foreground">{t("forgot.lead")}</p>
      <AuthForm action={requestPasswordReset} fields={["email"]} submitLabel={t("forgot.submit")} />
    </AuthShell>
  );
}
