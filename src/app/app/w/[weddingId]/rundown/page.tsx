import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Printer } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/features/auth/session";
import { getDashboardWedding } from "@/features/dashboard/queries";
import { canEdit, canView } from "@/features/members/access";
import { listMembers } from "@/features/members/queries";
import { AddRundownItemForm } from "@/features/rundown/add-item-form";
import { RundownRow } from "@/features/rundown/item-row";
import { computeEndClock, detectRundownConflicts } from "@/features/rundown/overlap";
import { listRundown, listSessions } from "@/features/rundown/queries";
import { groupBySession } from "@/features/rundown/schema";
import { RundownShiftControls } from "@/features/rundown/shift-controls";
import { getWeddingContext } from "@/features/weddings/queries";
import { formatClock, instantToLocalInput, timezoneLabel } from "@/lib/dates";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("rundown");
  return { title: t("title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function RundownPage({ params }: PageProps<"/app/w/[weddingId]/rundown">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/rundown`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const [t, tMembers] = await Promise.all([getTranslations("rundown"), getTranslations("members")]);
  if (!canView(context, "planning")) {
    return <p className="text-muted-foreground">{t("noAccess")}</p>;
  }

  const [sessions, items, wedding, rawMembers] = await Promise.all([
    listSessions(weddingId),
    listRundown(weddingId),
    getDashboardWedding(weddingId),
    listMembers(weddingId),
  ]);
  if (!wedding) notFound();

  const members = rawMembers.map((member) => ({
    id: member.id,
    name: member.name || tMembers(`roles.${member.role}`),
  }));
  const editable = canEdit(context, "planning");
  const groups = groupBySession(sessions, items);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
            {t("title")}
          </h1>
          <span className="hidden h-5 w-px bg-border sm:inline-block" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">
            {t("lead", { zone: timezoneLabel(wedding.timezone) })}
          </p>
        </div>
        <a
          href={`/app/w/${weddingId}/hari-h/cetak?doc=rundown`}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <Printer aria-hidden="true" className="size-4" strokeWidth={1.6} />
          Cetak PDF
        </a>
      </header>

      {editable ? (
        <AddRundownItemForm weddingId={weddingId} sessions={sessions} members={members} />
      ) : null}

      {groups.length === 0 ? <p className="text-muted-foreground">{t("empty")}</p> : null}

      {groups.map((group) => {
        const headingId = `session-${group.session?.id ?? "none"}`;
        const conflicts = detectRundownConflicts(group.items);
        const hasTimed = group.items.some((i) => i.startsAt !== null);
        return (
          <section key={headingId} className="flex flex-col gap-3" aria-labelledby={headingId}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2
                id={headingId}
                className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]"
              >
                {group.session?.name ?? t("noSession")}
              </h2>
              {editable && hasTimed ? (
                <RundownShiftControls weddingId={weddingId} sessionId={group.session?.id ?? null} />
              ) : null}
            </div>
            {group.items.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("emptySession")}</p>
            ) : (
              <ol className="flex flex-col gap-3">
                {group.items.map((item, idx) => (
                  <RundownRow
                    key={item.id}
                    weddingId={weddingId}
                    item={item}
                    sessions={sessions}
                    members={members}
                    clock={item.startsAt ? formatClock(item.startsAt, wedding.timezone) : null}
                    endClock={computeEndClock(item.startsAt, item.durationMin, wedding.timezone)}
                    hasConflict={conflicts.has(item.id)}
                    canMoveUp={idx > 0}
                    canMoveDown={idx < group.items.length - 1}
                    startsAtLocal={
                      item.startsAt
                        ? instantToLocalInput(item.startsAt, wedding.timezone)
                        : undefined
                    }
                    canEdit={editable}
                  />
                ))}
              </ol>
            )}
          </section>
        );
      })}
    </div>
  );
}
