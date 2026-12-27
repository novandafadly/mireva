import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { BrandMark } from "@/components/brand-mark";
import { brand } from "@/config/brand";
import { SignOutForm } from "@/components/sign-out-form";
import { signOut } from "@/features/auth/actions";

/** Kerangka daftar wedding dan pembuatan wedding: bilah cream editorial, konten satu kolom (D-042). */
export default async function HubLayout({ children }: LayoutProps<"/app">) {
  const t = await getTranslations("auth");
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 md:px-8">
          <Link
            href="/app"
            className="flex items-center gap-2 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandMark size={26} />
            <span className="font-heading text-2xl leading-none tracking-[-0.02em]">
              {brand.name}
            </span>
          </Link>
          <SignOutForm action={signOut}>
            <button
              type="submit"
              className="flex min-h-10 items-center rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground outline-none hover:border-input focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t("signOut")}
            </button>
          </SignOutForm>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 md:px-8 md:py-12">{children}</main>
    </>
  );
}
