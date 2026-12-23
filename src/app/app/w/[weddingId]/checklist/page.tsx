import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChevronDown, Circle, CircleCheck } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { BotanicalFlourish } from "@/components/botanical-flourish";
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
  const overallPercent =
    progress.total > 0 ? Math.floor((progress.done * 100) / progress.total) : 0;

  return (
    <div className="flex flex-col gap-5 md:gap-6">
      <header className="flex flex-wrap items-baseline gap-3">
        <h1 className="font-heading text-4xl leading-none font-normal tracking-[-0.02em] md:text-5xl">
          {t("title")}
        </h1>
        <span className="hidden h-5 w-px bg-border sm:inline-block" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">{context.displayName}</p>
      </header>

      {progress.total > 0 ? (
        <section
          aria-label={t("progress", { done: progress.done, total: progress.total })}
          className="relative overflow-hidden rounded-3xl bg-nav p-6 text-nav-text shadow-card md:p-7"
        >
          <BotanicalFlourish className="absolute -right-8 -bottom-6 h-44 w-60 text-nav-label/60" />
          <div className="relative flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-medium text-nav-label">
                {t("progress", { done: progress.done, total: progress.total })}
              </p>
              <span className="text-2xl leading-none font-bold text-lime tabular-nums md:text-3xl">
                {overallPercent}%
              </span>
            </div>
            <ProgressBar
              percent={overallPercent}
              label={t("progress", { done: progress.done, total: progress.total })}
              onBrand
            />
          </div>
        </section>
      ) : null}

      {hasDrafts ? (
        <p
          className="rounded-2xl bg-soon-wash px-4 py-3 text-sm font-semibold text-soon text-pretty"
          role="note"
        >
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
            className="group/stage overflow-hidden rounded-3xl border border-border bg-card shadow-card"
          >
            <summary
              id={group.stage}
              className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-4 py-3 outline-none focus-visible:bg-muted md:px-6 [&::-webkit-details-marker]:hidden"
            >
              {complete ? (
                <CircleCheck
                  aria-hidden="true"
                  className="size-6 shrink-0 text-ok"
                  strokeWidth={1.75}
                />
              ) : (
                <Circle
                  aria-hidden="true"
                  className="size-6 shrink-0 text-brand-text"
                  strokeWidth={2.5}
                />
              )}
              <span className="min-w-0 flex-1 font-heading text-2xl leading-tight font-normal tracking-[-0.015em]">
                {t(`stages.${group.stage}`)}
              </span>
              <span
                className={
                  complete
                    ? "text-sm font-semibold text-ok tabular-nums"
                    : "text-sm text-muted-foreground tabular-nums"
                }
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
