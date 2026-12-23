import { Instrument_Serif } from "next/font/google";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { brand } from "@/config/brand";
import { cn } from "@/lib/utils";
import { BrandMark } from "./brand-mark";
import { MobileNav, type MobileNavItem } from "./mobile-nav";

export const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
});

function buildNavItems(
  t: Awaited<ReturnType<typeof getTranslations<"home">>>,
  isHome: boolean,
): MobileNavItem[] {
  const prefix = isHome ? "" : "/";
  return [
    { href: `${prefix}#simulasi`, label: t("nav.howItWorks") },
    { href: `${prefix}#keuangan`, label: t("nav.finance") },
    { href: `${prefix}#undangan`, label: t("nav.invitation") },
    { href: `${prefix}#hari-h`, label: t("nav.dayH") },
    { href: "/harga", label: t("nav.pricing"), isRoute: true },
  ];
}

export async function EditorialHeader({
  isHome = false,
  showProgress = false,
}: {
  isHome?: boolean;
  showProgress?: boolean;
}) {
  const t = await getTranslations("home");
  const navItems = buildNavItems(t, isHome);

  return (
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-md"
      style={{
        borderColor: "var(--lp-line-soft)",
        backgroundColor: "var(--lp-header-bg)",
      }}
    >
      <div className="relative mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5 md:px-10">
        <Link
          href={isHome ? "#top" : "/"}
          className="flex shrink-0 items-center gap-2"
          style={{ color: "var(--lp-ink)" }}
        >
          <BrandMark size={26} />
          <span className="lp-display text-[1.5rem] leading-none font-normal">{brand.name}</span>
        </Link>

        <nav aria-label={t("navLabel")} className="hidden items-center gap-7 text-sm md:flex">
          {navItems.map((item) =>
            item.isRoute ? (
              <Link
                key={item.href}
                href={item.href}
                className="lp-nav-link transition-opacity hover:opacity-70"
                style={{ color: "var(--lp-ink-2)" }}
              >
                {item.label}
              </Link>
            ) : (
              <a
                key={item.href}
                href={item.href}
                data-nav-section={isHome ? item.href.slice(1) : undefined}
                className="lp-nav-link transition-colors hover:opacity-75"
                style={{ color: "var(--lp-ink-2)" }}
              >
                {item.label}
              </a>
            ),
          )}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/masuk"
            className="hidden min-h-9 items-center px-3 text-sm font-medium transition-opacity hover:opacity-70 sm:inline-flex"
            style={{ color: "var(--lp-ink-2)" }}
          >
            {t("signIn")}
          </Link>
          <Link
            href="/daftar"
            className="lp-btn-primary inline-flex h-9 items-center px-3.5 text-sm font-medium whitespace-nowrap sm:px-4"
          >
            {t("signUp")}
          </Link>
          <MobileNav
            items={navItems}
            signInLabel={t("signIn")}
            signUpLabel={t("signUp")}
            openLabel={t("menuLabel")}
            closeLabel={t("menuCloseLabel")}
            navLabel={t("navLabel")}
          />
        </div>
      </div>
      {showProgress ? <div className="lp-scroll-progress" aria-hidden="true" /> : null}
    </header>
  );
}

export async function EditorialFooter({ isHome = false }: { isHome?: boolean }) {
  const t = await getTranslations("home");
  const prefix = isHome ? "" : "/";

  return (
    <footer className="mt-auto border-t py-12" style={{ borderColor: "var(--lp-line-soft)" }}>
      <div className="mx-auto max-w-6xl px-5 md:px-10">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <BrandMark size={24} />
              <span className="text-sm font-semibold" style={{ color: "var(--lp-ink)" }}>
                {brand.name}
              </span>
            </div>
            <p
              className="mt-3 max-w-xs text-xs leading-relaxed"
              style={{ color: "var(--lp-ink-muted)" }}
            >
              {t("footer.tagline")}
            </p>
          </div>

          <div>
            <div className="text-xs font-medium" style={{ color: "var(--lp-ink)" }}>
              {t("footer.productHeading")}
            </div>
            <ul className="mt-3 space-y-2 text-xs" style={{ color: "var(--lp-ink-muted)" }}>
              <li>
                <a href={`${prefix}#simulasi`} className="hover:opacity-70">
                  {t("footer.productLinks.simulator")}
                </a>
              </li>
              <li>
                <a href={`${prefix}#keuangan`} className="hover:opacity-70">
                  {t("footer.productLinks.finance")}
                </a>
              </li>
              <li>
                <a href={`${prefix}#undangan`} className="hover:opacity-70">
                  {t("footer.productLinks.invitation")}
                </a>
              </li>
              <li>
                <Link href="/harga" className="hover:opacity-70">
                  {t("footer.productLinks.pricing")}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <div className="text-xs font-medium" style={{ color: "var(--lp-ink)" }}>
              {t("footer.infoHeading")}
            </div>
            <nav aria-label={t("footer.legalNav")}>
              <ul className="mt-3 space-y-2 text-xs" style={{ color: "var(--lp-ink-muted)" }}>
                <li>
                  <Link href="/privasi" className="hover:opacity-70">
                    {t("footer.privacy")}
                  </Link>
                </li>
                <li>
                  <Link href="/syarat" className="hover:opacity-70">
                    {t("footer.terms")}
                  </Link>
                </li>
                <li>
                  <Link href="/status" className="hover:opacity-70">
                    {t("footer.status")}
                  </Link>
                </li>
              </ul>
            </nav>
          </div>
        </div>

        <div
          className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t pt-6 text-xs"
          style={{
            borderColor: "var(--lp-line-soft)",
            color: "var(--lp-ink-muted)",
          }}
        >
          <span>© {brand.name}</span>
          <span>{t("footer.note")}</span>
        </div>
      </div>
    </footer>
  );
}

/** Kerangka halaman publik editorial (/harga, /privasi, /syarat, /status) tanpa mengubah token /app. */
export function EditorialPageShell({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "lp-editorial flex flex-1 flex-col overflow-x-clip",
        instrumentSerif.variable,
        className,
      )}
    >
      <EditorialHeader />
      {children}
      <EditorialFooter />
    </div>
  );
}
