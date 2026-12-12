import Link from "next/link";
import { LogOut, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { brand } from "@/config/brand";
import { AssistantPanel } from "@/features/assistant/assistant-panel";
import { signOut } from "@/features/auth/actions";
import { BottomNav, SidebarNav, type NavItem } from "@/features/weddings/wedding-nav";

const FOOTER_LINK =
  "flex h-10 items-center gap-3 rounded-lg px-3 font-medium text-green-text hover:bg-green-active/60 outline-none focus-visible:ring-2 focus-visible:ring-green-label";

export default async function WeddingLayout({
  children,
  params,
}: LayoutProps<"/app/w/[weddingId]">) {
  const [{ weddingId }, t, auth] = await Promise.all([
    params,
    getTranslations("nav"),
    getTranslations("auth"),
  ]);
  const base = `/app/w/${weddingId}`;
  const sidebarItems: NavItem[] = [
    { key: "dashboard", href: `${base}/dasbor`, label: t("dashboard") },
    { key: "checklist", href: `${base}/checklist`, label: t("checklist"), group: t("groups.plan") },
    { key: "customs", href: `${base}/adat`, label: "Panduan Adat", group: t("groups.plan") },
    { key: "budget", href: `${base}/anggaran`, label: t("budget"), group: t("groups.money") },
    {
      key: "payments",
      href: `${base}/anggaran/pembayaran`,
      label: t("payments"),
      group: t("groups.money"),
    },
    {
      key: "vendors",
      href: `${base}/vendor`,
      label: t("vendors"),
      group: t("groups.money"),
    },
    {
      key: "guests",
      href: `${base}/tamu`,
      label: t("guests"),
      group: t("groups.day"),
    },
    {
      key: "sessions",
      href: `${base}/acara`,
      label: t("sessions"),
      group: t("groups.day"),
    },
    {
      key: "invitation",
      href: `${base}/undangan`,
      label: t("invitation"),
      group: t("groups.day"),
    },
    {
      key: "registry",
      href: `${base}/kado`,
      label: "Wishlist Kado",
      group: t("groups.day"),
    },
    {
      key: "moodboard",
      href: `${base}/moodboard`,
      label: t("moodboard"),
      group: t("groups.plan"),
    },
    {
      key: "seserahan",
      href: `${base}/seserahan`,
      label: t("seserahan"),
      group: t("groups.plan"),
    },
    {
      key: "uniforms",
      href: `${base}/seragam`,
      label: t("uniforms"),
      group: t("groups.plan"),
    },
    {
      key: "album",
      href: `${base}/album`,
      label: t("album"),
      group: t("groups.day"),
    },
    {
      key: "thankYou",
      href: `${base}/terima-kasih`,
      label: t("thankYou"),
      group: t("groups.day"),
    },
    {
      key: "assistant",
      href: `${base}/asisten`,
      label: t("assistant"),
      group: t("groups.plan"),
    },
    {
      key: "eventDay",
      href: `${base}/hari-h`,
      label: t("eventDay"),
      group: t("groups.day"),
    },
    { key: "rundown", href: `${base}/rundown`, label: t("rundown"), group: t("groups.day") },
    {
      key: "settings",
      href: `${base}/pengaturan`,
      label: t("settings"),
      group: t("groups.settings"),
    },
    {
      key: "members",
      href: `${base}/pengaturan/anggota`,
      label: t("members"),
      group: t("groups.settings"),
    },
  ];
  const bottomKeys = ["dashboard", "checklist", "rundown", "budget", "settings"];
  const bottomItems = bottomKeys.map((key) => sidebarItems.find((item) => item.key === key)!);

  return (
    <div className="flex min-h-full flex-1 flex-col md:flex-row">
      <aside className="hidden w-62 shrink-0 flex-col gap-2 bg-green p-4 md:flex md:sticky md:top-0 md:h-dvh md:overflow-y-auto">
        <Link
          href="/app?daftar=1"
          className="flex h-11 items-center px-3 font-heading text-[1.375rem] leading-none font-medium text-white"
        >
          {brand.name}
        </Link>
        <SidebarNav
          items={sidebarItems}
          label={t("menu")}
          footer={
            <>
              <Link href="/app?daftar=1" className={FOOTER_LINK}>
                <Users aria-hidden="true" className="size-5" strokeWidth={1.5} />
                {t("weddings")}
              </Link>
              <form action={signOut}>
                <button type="submit" className={`${FOOTER_LINK} w-full text-left`}>
                  <LogOut aria-hidden="true" className="size-5" strokeWidth={1.5} />
                  {auth("signOut")}
                </button>
              </form>
            </>
          }
        />
      </aside>

      <header className="flex h-14 shrink-0 items-center justify-between bg-green pr-2 pl-4 md:hidden">
        <Link
          href="/app?daftar=1"
          className="font-heading text-xl leading-none font-medium text-white"
        >
          {brand.name}
        </Link>
        <Link
          href="/app?daftar=1"
          aria-label={t("weddings")}
          className="ml-auto flex size-11 items-center justify-center text-green-text outline-none focus-visible:ring-2 focus-visible:ring-green-label"
        >
          <Users aria-hidden="true" className="size-5" strokeWidth={1.5} />
        </Link>
        <form action={signOut}>
          <button
            type="submit"
            aria-label={auth("signOut")}
            className="flex size-11 items-center justify-center text-green-text outline-none focus-visible:ring-2 focus-visible:ring-green-label"
          >
            <LogOut aria-hidden="true" className="size-5" strokeWidth={1.5} />
          </button>
        </form>
      </header>

      <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-4 py-4 md:px-10 md:py-8">
        {children}
      </main>
      <AssistantPanel weddingId={weddingId} />
      <BottomNav items={bottomItems} label={t("label")} />
    </div>
  );
}
