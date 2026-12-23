import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/features/auth/session";
import { listEventSessions } from "@/features/guests/queries";
import { AddEventSessionForm, EventSessionCard } from "@/features/guests/session-forms";
import { canEdit } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { formatClock, instantToLocalInput, timezoneLabel } from "@/lib/dates";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sessions");
  return { title: t("title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EventSessionsPage({ params }: PageProps<"/app/w/[weddingId]/acara">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/acara`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const [t, data] = await Promise.all([getTranslations("sessions"), listEventSessions(weddingId)]);
  if (!data) notFound();

  const editable = canEdit(context, "guests");

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-baseline gap-3">
        <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
          {t("title")}
        </h1>
        <span className="hidden h-5 w-px bg-border sm:inline-block" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">
          {t("lead", { zone: timezoneLabel(data.timezone) })}
        </p>
      </header>

      {editable ? <AddEventSessionForm weddingId={weddingId} timezone={data.timezone} /> : null}

      {data.sessions.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-border bg-card/60 p-8 text-center text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {data.sessions.map((session) => {
            const parts: string[] = [];
            if (session.startsAt) {
              const datePart = instantToLocalInput(session.startsAt, data.timezone).slice(0, 10);
              parts.push(`${datePart} · ${formatClock(session.startsAt, data.timezone)}`);
            }
            if (session.endsAt) {
              parts.push(`– ${formatClock(session.endsAt, data.timezone)}`);
            }
            return (
              <EventSessionCard
                key={session.id}
                weddingId={weddingId}
                session={session}
                timezone={data.timezone}
                canEdit={editable}
                scheduleLabel={parts.join(" ")}
              />
            );
          })}
        </ul>
      )}
    </div>
  );
}
