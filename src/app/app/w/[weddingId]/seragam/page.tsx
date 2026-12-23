import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/features/auth/session";
import { canEdit, canView } from "@/features/members/access";
import { getUniformPeople } from "@/features/seserahan/queries";
import { UniformsWorkspace } from "@/features/seserahan/uniforms-client";
import { getWeddingContext } from "@/features/weddings/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("uniforms");
  return { title: t("title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function UniformsPage({ params }: PageProps<"/app/w/[weddingId]/seragam">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/seragam`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const t = await getTranslations("uniforms");
  if (!canView(context, "seserahan")) {
    return <p className="text-muted-foreground">{t("noAccess")}</p>;
  }

  const people = await getUniformPeople(weddingId);
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-baseline gap-3">
        <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
          {t("title")}
        </h1>
        <span className="hidden h-5 w-px bg-border sm:inline-block" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">{t("lead")}</p>
      </header>
      <UniformsWorkspace
        weddingId={weddingId}
        people={people}
        editable={canEdit(context, "seserahan")}
      />
    </div>
  );
}
