import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import { signOut } from "@/features/auth/actions";

/** Kerangka daftar wedding dan pembuatan wedding: bilah hijau, konten satu kolom. */
export default async function HubLayout({ children }: LayoutProps<"/app">) {
  const t = await getTranslations("auth");
  return (
    <>
      <header className="flex h-14 items-center justify-between bg-green pr-2 pl-4 md:h-16 md:pr-8 md:pl-10">
        <Link
          href="/app"
          className="font-heading text-xl leading-none font-medium text-white md:text-[1.375rem]"
        >
          {brand.name}
        </Link>
        <form action={signOut}>
          <button
            type="submit"
            className="flex min-h-11 items-center px-3 font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-green-label"
          >
            {t("signOut")}
          </button>
        </form>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 md:px-10 md:py-10">
        {children}
      </main>
    </>
  );
}
