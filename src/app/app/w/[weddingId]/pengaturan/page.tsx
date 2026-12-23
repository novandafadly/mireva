import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/features/auth/session";
import { getWeddingContext, getWeddingDetails } from "@/features/weddings/queries";
import {
  WeddingArchiveControl,
  WeddingDataExportControl,
  WeddingMetadataForm,
  WeddingPermanentDeleteControl,
} from "@/features/weddings/settings-forms";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("settings");
  return { title: t("title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function WeddingSettingsPage({
  params,
}: PageProps<"/app/w/[weddingId]/pengaturan">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/pengaturan`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const [wedding, t] = await Promise.all([
    getWeddingDetails(weddingId),
    getTranslations("settings"),
  ]);
  if (!wedding) notFound();

  const isOwner = context.role === "owner";

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted-foreground">{wedding.displayName}</p>
          <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
            {t("title")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("lead")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isOwner ? (
            <Link
              href={`/app/w/${weddingId}/pengaturan/paket`}
              className={buttonVariants({ variant: "outline" })}
            >
              {t("billing")}
            </Link>
          ) : null}
          <a
            href={`/app/w/${weddingId}/pengaturan/laporan-akhir`}
            className={buttonVariants({ variant: "outline" })}
          >
            {t("finalReport")}
          </a>
          <Link
            href={`/app/w/${weddingId}/pengaturan/anggota`}
            className={buttonVariants({ variant: "outline" })}
          >
            {t("manageMembers")}
          </Link>
        </div>
      </header>

      {isOwner ? (
        <>
          <WeddingMetadataForm wedding={wedding} />
          <WeddingDataExportControl weddingId={wedding.id} />
          <WeddingArchiveControl weddingId={wedding.id} status={wedding.status} />
          <WeddingPermanentDeleteControl weddingId={wedding.id} displayName={wedding.displayName} />
        </>
      ) : (
        <p className="text-sm text-muted-foreground">{t("ownerOnly")}</p>
      )}
    </div>
  );
}
