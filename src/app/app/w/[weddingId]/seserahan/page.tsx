import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/features/auth/session";
import { canEdit, canView } from "@/features/members/access";
import { getBudgetOptions, getSeserahan } from "@/features/seserahan/queries";
import { SeserahanWorkspace } from "@/features/seserahan/seserahan-client";
import { getWeddingContext } from "@/features/weddings/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("seserahan");
  return { title: t("title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function SeserahanPage({ params }: PageProps<"/app/w/[weddingId]/seserahan">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/seserahan`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const t = await getTranslations("seserahan");
  if (!canView(context, "seserahan")) {
    return <p className="text-muted-foreground">{t("noAccess")}</p>;
  }

  const canLinkBudget = canEdit(context, "seserahan") && canEdit(context, "budget");
  const [items, budgetOptions] = await Promise.all([
    getSeserahan(weddingId),
    canView(context, "budget") ? getBudgetOptions(weddingId) : Promise.resolve([]),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-heading text-3xl leading-tight font-extrabold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("lead")}</p>
      </header>
      <SeserahanWorkspace
        weddingId={weddingId}
        items={items}
        editable={canEdit(context, "seserahan")}
        canLinkBudget={canLinkBudget}
        budgetOptions={budgetOptions}
      />
    </div>
  );
}
