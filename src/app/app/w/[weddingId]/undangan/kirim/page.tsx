import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/features/auth/session";
import { SendGuestRow } from "@/features/invitation/owner-forms";
import { getInvitationSendData } from "@/features/invitation/queries";
import { canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { siteUrl } from "@/lib/site-url";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("invitation");
  return { title: t("send.title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function InvitationSendPage({
  params,
}: PageProps<"/app/w/[weddingId]/undangan/kirim">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/undangan/kirim`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const t = await getTranslations("invitation");
  if (!canView(context, "invitation") || !canView(context, "guests")) {
    return <p className="text-muted-foreground">{t("send.noAccess")}</p>;
  }

  const [data, origin] = await Promise.all([getInvitationSendData(weddingId), siteUrl()]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link
          href={`/app/w/${weddingId}/undangan`}
          className="text-sm font-medium text-primary underline underline-offset-4"
        >
          ← {t("backToEditor")}
        </Link>
        <h1 className="font-heading text-2xl font-semibold">{t("send.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("send.lead")}</p>
        <p className="rounded-lg border border-line bg-card p-3 text-xs text-muted-foreground">
          {t("send.sentDisclaimer")}
        </p>
      </div>

      {!data.slug || data.status !== "published" ? (
        <p className="rounded-xl border border-dashed border-line p-6 text-center text-muted-foreground">
          {t("send.notPublished")}
        </p>
      ) : data.guests.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-6 text-center text-muted-foreground">
          {t("send.emptyGuests")}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {data.guests.map((guest) => (
            <SendGuestRow
              key={guest.id}
              weddingId={weddingId}
              guest={guest}
              origin={origin}
              slug={data.slug!}
              waMessageTemplate={data.waMessageTemplate}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
