import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/features/auth/session";
import { CustomsManagerClient } from "@/features/customs/customs-client";
import { getWeddingCustomsData } from "@/features/customs/queries";
import { canEdit, canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";

export const metadata: Metadata = {
  title: "Panduan & Template Adat",
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function WeddingCustomsPage({ params }: PageProps<"/app/w/[weddingId]/adat">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/adat`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  if (!canView(context, "planning")) {
    return (
      <p className="text-muted-foreground">Kamu nggak punya izin buat melihat panduan adat.</p>
    );
  }

  const data = await getWeddingCustomsData(weddingId);
  const active = context.status === "active";

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
          Panduan &amp; Template Adat
        </h1>
        <p className="text-sm text-muted-foreground">
          8 template adat Indonesia siap diimpor ke checklist persiapan kamu. Konten yang belum
          ditandatangani reviewer adat ditandai sebagai draf.
        </p>
      </header>

      <CustomsManagerClient
        weddingId={weddingId}
        initialSelected={data.selectedCustoms}
        templates={data.templates}
        importedKeys={data.importedKeys}
        isOwner={context.role === "owner" && active}
        canEditPlanning={canEdit(context, "planning") && active}
      />
    </div>
  );
}
