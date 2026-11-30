import Link from "next/link";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageLoading } from "@/components/page-loading";
import { brand } from "@/config/brand";
import { signOut } from "@/features/auth/actions";

export default async function AppLayout({ children }: LayoutProps<"/app">) {
  const t = await getTranslations("auth");
  return (
    <div className="group/app flex flex-1 flex-col">
      <header className="bg-shell text-shell-foreground">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center group-has-[[data-wide]]/app:max-w-5xl justify-between px-4">
          <Link href="/app" className="font-heading text-xl font-bold tracking-tight">
            {brand.name}
          </Link>
          <form action={signOut}>
            <button
              type="submit"
              className="flex h-11 items-center rounded-lg px-3 text-sm font-medium hover:bg-sidebar-accent"
            >
              {t("signOut")}
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 group-has-[[data-wide]]/app:max-w-5xl px-4 py-8">
        <Suspense fallback={<PageLoading />}>{children}</Suspense>
      </main>
    </div>
  );
}
