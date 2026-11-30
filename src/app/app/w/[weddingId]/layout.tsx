import { getTranslations } from "next-intl/server";
import { WeddingNav } from "@/components/wedding-nav";

export default async function WeddingLayout({
  children,
  params,
}: LayoutProps<"/app/w/[weddingId]">) {
  const [{ weddingId }, t] = await Promise.all([params, getTranslations("nav")]);
  const base = `/app/w/${weddingId}`;
  const links = [
    { href: `${base}/dasbor`, label: t("dashboard") },
    { href: `${base}/checklist`, label: t("checklist") },
    { href: `${base}/rundown`, label: t("rundown") },
    { href: `${base}/anggaran`, label: t("budget") },
    { href: `${base}/pengaturan/anggota`, label: t("members") },
    { href: "/app", label: t("weddings") },
  ];
  return (
    <div className="flex flex-col gap-8">
      <WeddingNav label={t("label")} links={links} />
      {children}
    </div>
  );
}
