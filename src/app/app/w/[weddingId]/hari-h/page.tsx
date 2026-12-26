import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/features/auth/session";
import { getEventDayDashboardData } from "@/features/event-day/queries";
import { EventDayRealtimeDashboard } from "@/features/event-day/realtime-dashboard";
import { canEdit, canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("eventDay");
  return { title: t("title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EventDayPage({ params }: PageProps<"/app/w/[weddingId]/hari-h">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/hari-h`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const t = await getTranslations("eventDay");
  if (!canView(context, "event_day")) {
    return <p className="text-muted-foreground">{t("noAccess")}</p>;
  }

  const data = await getEventDayDashboardData(weddingId);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
            {t("title")}
          </h1>
          <span className="hidden h-5 w-px bg-border sm:inline-block" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">{t("lead")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/app/w/${weddingId}/hari-h/kesiapan`}
            className={buttonVariants({ variant: "outline" })}
          >
            Kesiapan H-1 &amp; PDF
          </Link>
          <Link
            href={`/app/w/${weddingId}/hari-h/crew`}
            className={buttonVariants({ variant: "default" })}
          >
            {t("crewLink")}
          </Link>
        </div>
      </header>

      {!canView(context, "guests") ? (
        <p role="note" className="rounded-2xl bg-soon-wash px-4 py-3 text-sm text-soon">
          {t("guestsHidden")}
        </p>
      ) : null}

      <EventDayRealtimeDashboard
        weddingId={weddingId}
        initial={data}
        isOwner={context.role === "owner" && context.status === "active"}
        canEdit={canEdit(context, "event_day")}
      />
    </div>
  );
}
