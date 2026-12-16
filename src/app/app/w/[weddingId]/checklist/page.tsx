import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChevronDown, Circle, CircleCheck } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ProgressBar } from "@/components/progress-bar";
import { listChecklistAttachments } from "@/features/attachments/queries";
import { requireUser } from "@/features/auth/session";
import { AddItemForm } from "@/features/checklist/add-item-form";
import { StageDetails } from "@/features/checklist/stage-details";
import { ItemRow } from "@/features/checklist/item-row";
import { listChecklist } from "@/features/checklist/queries";
import { groupByStage } from "@/features/checklist/schema";
import { getDashboardWedding } from "@/features/dashboard/queries";
import { checklistProgress } from "@/features/dashboard/summary";
import { canEdit, canView } from "@/features/members/access";
import { listMembers } from "@/features/members/queries";
import { getWeddingContext } from "@/features/weddings/queries";
import { dateInZone, daysBetween } from "@/lib/dates";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("checklist");
  return { title: t("title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ChecklistPage({ params }: PageProps<"/app/w/[weddingId]/checklist">) {
  const { weddingId } = await params;
  const user = await requireUser(`/app/w/${weddingId}/checklist`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const t = await getTranslations("checklist");
  if (!canView(context, "planning")) {
    return <p className="text-muted-foreground">{t("noAccess")}</p>;
  }

  const [items, attachments, members, wedding, format] = await Promise.all([
    listChecklist(weddingId),
    listChecklistAttachments(weddingId),
    listMembers(weddingId),
    getDashboardWedding(weddingId),
    getFormatter(),
  ]);
  if (!wedding) notFound();

  const editable = canEdit(context, "planning");
  const active = context.status === "active";
  const today = dateInZone(new Date(), wedding.timezone);
  const assignees = members.map((member) => ({ id: member.id, name: member.name || "?" }));
  const names = new Map(assignees.map((member) => [member.id, member.name]));
  const groups = groupByStage(items);
  const hasDrafts = items.some((item) => item.needsReview);

  const progress = checklistProgress(items);

  return (
    <div className="flex flex-col gap-4 md:gap-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl leading-tight font-extrabold">{t("title")}</h1>
          <p className="mt-1 text-muted-foreground">
            {context.displayName}
            {progress.total > 0 ? (
              <span className="block md:inline">
                <span className="hidden md:inline">{" — "}</span>
                {t("progress", { done: progress.done, total: progress.total })}
              </span>
            ) : null}
          </p>
        </div>
      </header>

      {hasDrafts ? (
        <p className="rounded-lg bg-muted px-3 py-2 font-semibold text-pretty" role="note">
          {t("draftNote")}
        </p>
      ) : null}

      {editable ? <AddItemForm weddingId={weddingId} assignees={assignees} /> : null}

      {groups.length === 0 ? <p className="text-muted-foreground">{t("empty")}</p> : null}

      {groups.map((group) => {
        const complete = group.done === group.total;
        return (
          <StageDetails
            key={group.stage}
            defaultOpen={!complete}
            className="group/stage overflow-hidden rounded-2xl border bg-card shadow-card"
          >
            <summary
              id={group.stage}
              className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-4 py-2 outline-none focus-visible:bg-muted md:px-6 [&::-webkit-details-marker]:hidden"
            >
              {complete ? (
                <CircleCheck
                  aria-hidden="true"
                  className="size-6 shrink-0 text-brand-text"
                  strokeWidth={1.5}
                />
              ) : (
                <Circle
                  aria-hidden="true"
                  className="size-6 shrink-0 text-brand-text"
                  strokeWidth={3}
                />
              )}
              <span className="min-w-0 flex-1 font-heading text-lg leading-snug font-extrabold">
                {t(`stages.${group.stage}`)}
              </span>
              <span
                className={complete ? "font-semibold text-brand-text" : "text-muted-foreground"}
              >
                {t("stageProgress", { done: group.done, total: group.total })}
              </span>
              {complete ? null : (
                <span className="hidden w-24 shrink-0 sm:block">
                  <ProgressBar
                    percent={Math.floor((group.done * 100) / group.total)}
                    label={t("stageProgress", { done: group.done, total: group.total })}
                  />
                </span>
              )}
              <ChevronDown
                aria-hidden="true"
                className="size-5 shrink-0 text-muted-foreground transition-transform group-open/stage:rotate-180"
                strokeWidth={1.5}
              />
            </summary>
            <ul>
              {group.items.map((item) => {
                const isMine = item.assigneeMemberId === context.memberId;
                return (
                  <ItemRow
                    key={item.id}
                    weddingId={weddingId}
                    item={item}
                    assignees={assignees}
                    assigneeName={
                      item.assigneeMemberId ? (names.get(item.assigneeMemberId) ?? null) : null
                    }
                    dueLabel={
                      item.dueDate
                        ? format.dateTime(new Date(`${item.dueDate}T00:00:00Z`), {
                            dateStyle: "medium",
                            timeZone: "UTC",
                          })
                        : null
                    }
                    hDays={
                      item.dueDate && wedding.dateStart
                        ? daysBetween(item.dueDate, wedding.dateStart)
                        : null
                    }
                    overdue={item.dueDate !== null && item.dueDate < today}
                    canEdit={editable}
                    canSetStatus={editable || (isMine && active)}
                    isMine={isMine}
                    attachments={attachments.get(item.id) ?? []}
                  />
                );
              })}
            </ul>
          </StageDetails>
        );
      })}
    </div>
  );
}
