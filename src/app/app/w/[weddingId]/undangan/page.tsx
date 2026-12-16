import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/features/auth/session";
import {
  InvitationEditorForm,
  InvitationThemeForm,
  MessageModerationRow,
} from "@/features/invitation/owner-forms";
import { getOwnerInvitationData } from "@/features/invitation/queries";
import { canEdit, canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("invitation");
  return { title: t("title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function InvitationPage({ params }: PageProps<"/app/w/[weddingId]/undangan">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/undangan`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const t = await getTranslations("invitation");
  if (!canView(context, "invitation")) {
    return <p className="text-muted-foreground">{t("noAccess")}</p>;
  }

  const data = await getOwnerInvitationData(weddingId);
  if (!data) notFound();

  const editable = canEdit(context, "invitation");

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-extrabold">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("lead")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/app/w/${weddingId}/undangan/pratinjau`}
            className={buttonVariants({ variant: "outline" })}
          >
            {t("previewLink")}
          </Link>
          <Link
            href={`/app/w/${weddingId}/undangan/kirim`}
            className={buttonVariants({ variant: "default" })}
          >
            {t("sendLink")}
          </Link>
        </div>
      </header>

      {data.exists && data.status === "published" ? (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
          <span>{t("publishedNotice")} </span>
          <a
            href={`/u/${data.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-brand-text underline underline-offset-4"
          >
            /u/{data.slug}
          </a>
        </div>
      ) : null}

      <InvitationEditorForm data={data} canEdit={editable} />
      {data.exists ? <InvitationThemeForm data={data} canEdit={editable} /> : null}

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-card p-5">
        <h2 className="font-heading text-lg font-extrabold">{t("moderation.title")}</h2>
        {data.messages.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("moderation.empty")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.messages.map((message) => (
              <MessageModerationRow
                key={message.id}
                weddingId={weddingId}
                message={message}
                canEdit={editable}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
