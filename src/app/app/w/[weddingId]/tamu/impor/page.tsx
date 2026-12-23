import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/features/auth/session";
import { GuestImportClient } from "@/features/guests/guest-import-client";
import { getGuestsImportContext } from "@/features/guests/queries";
import { canEdit } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("guests");
  return { title: t("import.title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function GuestImportPage({
  params,
}: PageProps<"/app/w/[weddingId]/tamu/impor">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/tamu/impor`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const t = await getTranslations("guests");
  if (!canEdit(context, "guests")) {
    return <p className="text-muted-foreground">{t("errors.forbidden")}</p>;
  }

  const importContext = await getGuestsImportContext(weddingId);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link
          href={`/app/w/${weddingId}/tamu`}
          className="text-sm font-medium text-brand-text underline underline-offset-4"
        >
          ← {t("backToList")}
        </Link>
        <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
          {t("import.title")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("import.lead")}</p>
      </div>

      <GuestImportClient
        weddingId={weddingId}
        existing={importContext.existing}
        sessions={importContext.sessions}
      />
    </div>
  );
}
