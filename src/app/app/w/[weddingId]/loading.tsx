import { getTranslations } from "next-intl/server";
import { PageSkeleton } from "@/components/page-skeleton";

/** Tampil seketika saat berpindah antarhalaman ruang kerja, sebelum datanya siap. */
export default async function WeddingLoading() {
  const t = await getTranslations("common");
  return <PageSkeleton label={t("loading")} />;
}
