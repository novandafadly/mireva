import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { resendConfirmationEmail, signIn } from "@/features/auth/actions";
import { AuthFormWithCaptcha as AuthForm } from "@/features/auth/auth-form-runtime";
import { ChevronRight } from "lucide-react";
import { AuthShell, authLinkClass } from "@/features/auth/auth-shell";
import { GoogleButton } from "@/features/auth/google-button";
import { safeNextPath } from "@/lib/redirects";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.signIn");
  return { title: t("title") };
}

export default async function SignInPage({ searchParams }: PageProps<"/masuk">) {
  const params = await searchParams;
  const nextPath = safeNextPath(params.lanjut);
  const t = await getTranslations("auth");
  const linkError = params.galat === "tautan";
  const next = `?lanjut=${encodeURIComponent(nextPath)}`;

  return (
    <AuthShell
      title={t("signIn.title")}
      subtitle={t("subtitle.signIn")}
      footer={
        <>
          <span className="text-muted-foreground">{t("signIn.noAccount")}</span>
          <Link href={`/daftar${next}`} className={authLinkClass}>
            {t("signIn.toSignUp")}
            <ChevronRight aria-hidden="true" className="size-4" strokeWidth={1.5} />
          </Link>
        </>
      }
    >
      {params.galat ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>
            {t(linkError ? "errors.linkInvalid" : "errors.generic")}
          </AlertDescription>
        </Alert>
      ) : null}
      <AuthForm
        action={signIn}
        fields={["email", "password"]}
        submitLabel={t("signIn.submit")}
        nextPath={nextPath}
        aside={
          <Link href="/lupa-sandi" className={`${authLinkClass} -mt-2 -mb-1 self-end`}>
            {t("signIn.forgot")}
          </Link>
        }
      />
      <p className="text-center text-muted-foreground">{t("or")}</p>
      <GoogleButton nextPath={nextPath} />
      <details className="rounded-2xl border border-border bg-muted/40 px-4 py-3 text-sm">
        <summary className="cursor-pointer font-medium text-brand-text">
          Belum menerima email konfirmasi?
        </summary>
        <div className="pt-3">
          <AuthForm
            action={resendConfirmationEmail}
            fields={["email"]}
            submitLabel="Kirim ulang konfirmasi"
            nextPath={nextPath}
          />
        </div>
      </details>
    </AuthShell>
  );
}
