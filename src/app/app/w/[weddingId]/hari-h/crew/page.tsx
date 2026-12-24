import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/features/auth/session";
import { CreateCrewAccessForm, CrewAccessRow } from "@/features/event-day/crew-forms";
import { listCrewAccess } from "@/features/event-day/queries";
import { canEdit, canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { DEFAULT_TIMEZONE, isWeddingTimezone } from "@/lib/dates";
import { siteUrl } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("eventDay");
  return { title: t("crew.title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EventDayCrewPage({
  params,
}: PageProps<"/app/w/[weddingId]/hari-h/crew">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/hari-h/crew`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const t = await getTranslations("eventDay");
  if (!canView(context, "event_day")) {
    return <p className="text-muted-foreground">{t("noAccess")}</p>;
  }

  const supabase = await createClient();
  const [items, origin, weddingRes] = await Promise.all([
    listCrewAccess(weddingId),
    siteUrl(),
    supabase.from("weddings").select("timezone").eq("id", weddingId).maybeSingle(),
  ]);
  const rawTz = (weddingRes.data?.timezone as string | undefined) ?? DEFAULT_TIMEZONE;
  const timezone = isWeddingTimezone(rawTz) ? rawTz : DEFAULT_TIMEZONE;
  const nowIso = new Date().toISOString();
  const editable = canEdit(context, "event_day");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link
          href={`/app/w/${weddingId}/hari-h`}
          className="text-sm font-medium text-brand-text underline underline-offset-4"
        >
          ← {t("backToDashboard")}
        </Link>
        <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
          {t("crew.title")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("crew.lead")}</p>
      </div>

      {editable ? <CreateCrewAccessForm weddingId={weddingId} origin={origin} /> : null}

      {items.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-border bg-card/60 p-8 text-center text-muted-foreground">
          {t("crew.empty")}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <CrewAccessRow
              key={item.id}
              weddingId={weddingId}
              item={item}
              canEdit={editable}
              nowIso={nowIso}
              timezone={timezone}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
