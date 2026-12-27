import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageLoading } from "@/components/page-loading";
import { SignOutForm } from "@/components/sign-out-form";
import { signOut } from "@/features/auth/actions";
import { AuthShell, authLinkClass } from "@/features/auth/auth-shell";
import { requireUser } from "@/features/auth/session";
import { JoinForm } from "@/features/members/join-form";

export const metadata: Metadata = { robots: { index: false } };

export default function JoinPage(props: PageProps<"/gabung/[token]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Join {...props} />
    </Suspense>
  );
}

async function Join({ params }: PageProps<"/gabung/[token]">) {
  const { token } = await params;
  // Bergabung adalah perubahan data, jadi tidak dilakukan saat halaman dibuka:
  // pengguna harus menekan tombol (pemindai link di email tidak ikut memicunya).
  const user = await requireUser(`/gabung/${token}`);
  const t = await getTranslations();

  return (
    <AuthShell
      title={t("join.title")}
      footer={
        user.email ? (
          <>
            <span className="min-w-0 text-muted-foreground">
              {t("join.signedInAs", { email: user.email })}
            </span>
            <SignOutForm action={signOut}>
              <input type="hidden" name="lanjut" value={`/gabung/${token}`} />
              <button type="submit" className={authLinkClass}>
                {t("auth.signOut")}
              </button>
            </SignOutForm>
          </>
        ) : undefined
      }
    >
      <p className="text-pretty">{t("join.lead")}</p>
      <JoinForm token={token} />
      <p className="text-center text-pretty text-muted-foreground">{t("join.switchAccount")}</p>
    </AuthShell>
  );
}
