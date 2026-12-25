import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { BrandMark } from "@/components/brand-mark";
import { brand } from "@/config/brand";
import { isAiAvailable } from "@/lib/ai/availability";
import { AssistantPanel } from "@/features/assistant/assistant-panel";
import { signOut } from "@/features/auth/actions";
import { getUser } from "@/features/auth/session";
import { NotificationBell } from "@/features/notifications/notification-bell";
import { getMyNotifications } from "@/features/notifications/queries";
import { AccountMenu } from "@/features/weddings/account-menu";
import { filterByAccess, filterTopNavByAccess } from "@/features/weddings/command-helpers";
import { CommandPalette, type CommandEntry } from "@/features/weddings/command-palette";
import { getWeddingContext } from "@/features/weddings/queries";
import {
  BottomNav,
  SubNav,
  TopNav,
  type SubNavGroup,
  type TopNavItem,
} from "@/features/weddings/wedding-nav";
import { DEFAULT_TIMEZONE } from "@/lib/dates";
import type { ModuleKey } from "@/features/members/schema";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function WeddingLayout({
  children,
  params,
}: LayoutProps<"/app/w/[weddingId]">) {
  const [{ weddingId }, t, auth, user] = await Promise.all([
    params,
    getTranslations("nav"),
    getTranslations("auth"),
    getUser(),
  ]);
  const validWedding = Boolean(user && UUID.test(weddingId));
  const [context, notifications] = await Promise.all([
    validWedding && user ? getWeddingContext(weddingId, user.id) : Promise.resolve(null),
    validWedding && user
      ? getMyNotifications(weddingId, user.id)
      : Promise.resolve({ items: [], unreadCount: 0, timezone: DEFAULT_TIMEZONE }),
  ]);
  const displayName = context?.displayName ?? brand.name;
  const base = `/app/w/${weddingId}`;

  const allTopItems: TopNavItem[] = [
    {
      key: "dashboard",
      href: `${base}/dasbor`,
      label: t("dashboard"),
      matchPrefixes: [`${base}/dasbor`],
    },
    {
      key: "checklist",
      href: `${base}/checklist`,
      label: "Agenda",
      matchPrefixes: [
        `${base}/checklist`,
        `${base}/acara`,
        `${base}/rundown`,
        `${base}/adat`,
        `${base}/moodboard`,
        `${base}/seserahan`,
        `${base}/seragam`,
      ],
    },
    {
      key: "budget",
      href: `${base}/anggaran`,
      label: t("budget"),
      matchPrefixes: [`${base}/anggaran`],
    },
    {
      key: "vendors",
      href: `${base}/vendor`,
      label: t("vendors"),
      matchPrefixes: [`${base}/vendor`],
    },
    {
      key: "guests",
      href: `${base}/tamu`,
      label: t("guests"),
      matchPrefixes: [
        `${base}/tamu`,
        `${base}/undangan`,
        `${base}/kado`,
        `${base}/hari-h`,
        `${base}/album`,
        `${base}/terima-kasih`,
      ],
    },
  ];

  type GuardedSubLink = {
    href: string;
    label: string;
    exact?: boolean;
    requiredModules?: readonly ModuleKey[];
  };
  type GuardedSubGroup = Omit<SubNavGroup, "links"> & { links: GuardedSubLink[] };

  const rawSubGroups: GuardedSubGroup[] = [
    {
      key: "agenda",
      label: "Submenu Agenda",
      matchPrefixes: allTopItems[1]!.matchPrefixes!,
      links: [
        { href: `${base}/checklist`, label: t("checklist"), requiredModules: ["planning"] },
        { href: `${base}/acara`, label: t("sessions"), requiredModules: ["planning"] },
        { href: `${base}/rundown`, label: t("rundown"), requiredModules: ["planning"] },
        { href: `${base}/adat`, label: "Panduan Adat", requiredModules: ["planning"] },
        { href: `${base}/moodboard`, label: t("moodboard"), requiredModules: ["moodboard"] },
        { href: `${base}/seserahan`, label: t("seserahan"), requiredModules: ["seserahan"] },
        { href: `${base}/seragam`, label: t("uniforms"), requiredModules: ["planning"] },
      ],
    },
    {
      key: "budget",
      label: "Submenu Anggaran",
      matchPrefixes: [`${base}/anggaran`],
      links: [
        { href: `${base}/anggaran`, label: "Ringkasan", exact: true, requiredModules: ["budget"] },
        { href: `${base}/anggaran/pembayaran`, label: t("payments"), requiredModules: ["budget"] },
        {
          href: `${base}/anggaran/pindai-struk`,
          label: "Pindai Struk",
          requiredModules: ["budget"],
        },
        {
          href: `${base}/anggaran/amplop-kado`,
          label: "Amplop & Kado",
          requiredModules: ["budget"],
        },
        {
          href: `${base}/anggaran/lanjutan`,
          label: "Keuangan Lanjutan",
          requiredModules: ["budget"],
        },
      ],
    },
    {
      key: "vendors",
      label: "Submenu Vendor",
      matchPrefixes: [`${base}/vendor`],
      links: [
        {
          href: `${base}/vendor`,
          label: "Daftar Vendor",
          exact: true,
          requiredModules: ["vendors"],
        },
        { href: `${base}/vendor/bandingkan`, label: "Bandingkan", requiredModules: ["vendors"] },
      ],
    },
    {
      key: "guests",
      label: "Submenu Tamu & Hari H",
      matchPrefixes: allTopItems[4]!.matchPrefixes!,
      links: [
        { href: `${base}/tamu`, label: "Daftar Tamu", exact: true, requiredModules: ["guests"] },
        { href: `${base}/tamu/grup`, label: "Grup", requiredModules: ["guests"] },
        { href: `${base}/tamu/impor`, label: "Impor", requiredModules: ["guests"] },
        {
          href: `${base}/undangan`,
          label: "Studio Undangan",
          exact: true,
          requiredModules: ["invitation"],
        },
        {
          href: `${base}/undangan/kirim`,
          label: "Kirim WA",
          requiredModules: ["invitation", "guests"],
        },
        { href: `${base}/kado`, label: "Wishlist Kado", requiredModules: ["registry"] },
        { href: `${base}/hari-h`, label: t("eventDay"), requiredModules: ["event_day"] },
        { href: `${base}/album`, label: t("album"), requiredModules: ["album"] },
        { href: `${base}/terima-kasih`, label: t("thankYou"), requiredModules: ["album"] },
      ],
    },
    {
      key: "settings",
      label: "Submenu Pengaturan",
      matchPrefixes: [`${base}/pengaturan`, `${base}/asisten`],
      links: [
        { href: `${base}/pengaturan`, label: t("settings"), exact: true },
        { href: `${base}/pengaturan/anggota`, label: t("members") },
        { href: `${base}/pengaturan/paket`, label: "Paket" },
        { href: `${base}/asisten`, label: t("assistant") },
      ],
    },
  ];

  const topItems = filterTopNavByAccess(
    allTopItems,
    { checklist: "agenda", budget: "budget", vendors: "vendors", guests: "guests" },
    rawSubGroups,
    context,
  );

  const aiOn = isAiAvailable();
  const isAiHref = (href: string) => href.endsWith("/asisten") || href.endsWith("/pindai-struk");
  const subGroups: SubNavGroup[] = rawSubGroups
    .map((group) => ({
      ...group,
      links: filterByAccess(group.links, context).filter((l) => aiOn || !isAiHref(l.href)),
    }))
    .filter((group) => group.links.length > 0);

  const rawCommandEntries: CommandEntry[] = [
    { href: `${base}/dasbor`, label: t("dashboard"), group: "Utama", keywords: "home ringkasan" },
    { href: `${base}/asisten`, label: t("assistant"), group: "Utama", keywords: "ai chat saran" },
    {
      href: `${base}/checklist`,
      label: t("checklist"),
      group: "Agenda",
      keywords: "tugas",
      requiredModules: ["planning"],
    },
    {
      href: `${base}/acara`,
      label: t("sessions"),
      group: "Agenda",
      keywords: "akad resepsi",
      requiredModules: ["planning"],
    },
    {
      href: `${base}/rundown`,
      label: t("rundown"),
      group: "Agenda",
      keywords: "jadwal waktu",
      requiredModules: ["planning"],
    },
    {
      href: `${base}/adat`,
      label: "Panduan Adat",
      group: "Agenda",
      keywords: "jawa sunda minang",
      requiredModules: ["planning"],
    },
    {
      href: `${base}/moodboard`,
      label: t("moodboard"),
      group: "Agenda",
      keywords: "palet warna",
      requiredModules: ["moodboard"],
    },
    {
      href: `${base}/seserahan`,
      label: t("seserahan"),
      group: "Agenda",
      keywords: "hantaran",
      requiredModules: ["seserahan"],
    },
    {
      href: `${base}/seragam`,
      label: t("uniforms"),
      group: "Agenda",
      keywords: "keluarga",
      requiredModules: ["planning"],
    },
    {
      href: `${base}/anggaran`,
      label: t("budget"),
      group: "Keuangan",
      keywords: "pagu biaya",
      requiredModules: ["budget"],
    },
    {
      href: `${base}/anggaran/pembayaran`,
      label: t("payments"),
      group: "Keuangan",
      keywords: "termin cicilan",
      requiredModules: ["budget"],
    },
    {
      href: `${base}/anggaran/pindai-struk`,
      label: "Pindai Struk",
      group: "Keuangan",
      keywords: "ocr nota",
      requiredModules: ["budget"],
    },
    {
      href: `${base}/anggaran/amplop-kado`,
      label: "Amplop & Kado",
      group: "Keuangan",
      keywords: "rekap hadiah",
      requiredModules: ["budget"],
    },
    {
      href: `${base}/anggaran/lanjutan`,
      label: "Keuangan Lanjutan",
      group: "Keuangan",
      keywords: "split biaya laporan",
      requiredModules: ["budget"],
    },
    {
      href: `${base}/vendor`,
      label: t("vendors"),
      group: "Vendor",
      keywords: "kontrak",
      requiredModules: ["vendors"],
    },
    {
      href: `${base}/vendor/bandingkan`,
      label: "Bandingkan Vendor",
      group: "Vendor",
      keywords: "komparasi",
      requiredModules: ["vendors"],
    },
    {
      href: `${base}/tamu`,
      label: "Daftar Tamu",
      group: "Tamu & Undangan",
      keywords: "rsvp",
      requiredModules: ["guests"],
    },
    {
      href: `${base}/tamu/grup`,
      label: "Grup Tamu",
      group: "Tamu & Undangan",
      requiredModules: ["guests"],
    },
    {
      href: `${base}/tamu/impor`,
      label: "Impor Tamu",
      group: "Tamu & Undangan",
      keywords: "csv",
      requiredModules: ["guests"],
    },
    {
      href: `${base}/undangan`,
      label: "Studio Undangan",
      group: "Tamu & Undangan",
      keywords: "template desain",
      requiredModules: ["invitation"],
    },
    {
      href: `${base}/undangan/pratinjau`,
      label: "Pratinjau Undangan",
      group: "Tamu & Undangan",
      requiredModules: ["invitation"],
    },
    {
      href: `${base}/undangan/kirim`,
      label: "Kirim Undangan WA",
      group: "Tamu & Undangan",
      keywords: "whatsapp broadcast",
      requiredModules: ["invitation", "guests"],
    },
    {
      href: `${base}/kado`,
      label: "Wishlist Kado",
      group: "Tamu & Undangan",
      requiredModules: ["registry"],
    },
    {
      href: `${base}/hari-h`,
      label: t("eventDay"),
      group: "Hari H",
      keywords: "qr check-in",
      requiredModules: ["event_day"],
    },
    {
      href: `${base}/hari-h/crew`,
      label: "Link Kru",
      group: "Hari H",
      requiredModules: ["event_day"],
    },
    {
      href: `${base}/hari-h/kesiapan`,
      label: "Kesiapan Hari H",
      group: "Hari H",
      requiredModules: ["event_day"],
    },
    {
      href: `${base}/album`,
      label: t("album"),
      group: "Hari H",
      keywords: "foto moderasi",
      requiredModules: ["album"],
    },
    {
      href: `${base}/terima-kasih`,
      label: t("thankYou"),
      group: "Hari H",
      requiredModules: ["album"],
    },
    { href: `${base}/pengaturan`, label: t("settings"), group: "Pengaturan" },
    { href: `${base}/pengaturan/anggota`, label: t("members"), group: "Pengaturan" },
    { href: `${base}/pengaturan/paket`, label: "Paket & Kuota", group: "Pengaturan" },
  ];

  const commandEntries = filterByAccess(rawCommandEntries, context).filter(
    (entry) => aiOn || !isAiHref(entry.href),
  );

  const accountLinks = filterByAccess(
    [
      { href: `${base}/undangan`, label: "Studio Undangan", requiredModules: ["invitation"] },
      { href: `${base}/hari-h`, label: t("eventDay"), requiredModules: ["event_day"] },
      { href: `${base}/asisten`, label: t("assistant") },
      { href: `${base}/pengaturan`, label: t("settings") },
      { href: `${base}/pengaturan/anggota`, label: t("members") },
      { href: `${base}/pengaturan/paket`, label: "Paket & Kuota" },
    ],
    context,
  ).filter((link) => aiOn || !isAiHref(link.href));

  return (
    <div className="flex min-h-full flex-1 flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 md:px-8">
          <Link
            href={`${base}/dasbor`}
            className="flex shrink-0 items-center gap-2 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandMark size={26} />
            <span className="font-heading text-2xl leading-none tracking-[-0.02em]">
              {brand.name}
            </span>
          </Link>

          <TopNav items={topItems} label={t("menu")} />

          <div className="flex items-center gap-2">
            <CommandPalette weddingId={weddingId} entries={commandEntries} />
            <NotificationBell
              weddingId={weddingId}
              initialItems={notifications.items}
              initialUnreadCount={notifications.unreadCount}
              timezone={notifications.timezone}
            />
            <AccountMenu
              displayName={displayName}
              links={accountLinks}
              weddingsLabel={t("weddings")}
              signOutLabel={auth("signOut")}
              menuLabel={t("account")}
              signOutAction={signOut}
            />
          </div>
        </div>
      </header>

      <SubNav groups={subGroups} />

      <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 pt-5 pb-10 md:px-8 md:py-8">
        {children}
      </main>
      {aiOn ? <AssistantPanel weddingId={weddingId} /> : null}
      <BottomNav items={topItems} label={t("label")} />
    </div>
  );
}
