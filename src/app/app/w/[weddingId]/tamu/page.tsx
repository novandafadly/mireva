import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/features/auth/session";
import { AddGuestForm, GuestRowCard } from "@/features/guests/guest-forms";
import { getGuestsPageData } from "@/features/guests/queries";
import { GUEST_CATEGORIES, GUEST_SIDES } from "@/features/guests/schema";
import { canEdit, canView } from "@/features/members/access";
import { getWeddingContext } from "@/features/weddings/queries";
import { summarizeSideQuotas } from "@/lib/guests/normalize";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("guests");
  return { title: t("title") };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function GuestsPage({
  params,
  searchParams,
}: PageProps<"/app/w/[weddingId]/tamu">) {
  const [{ weddingId }, query] = await Promise.all([params, searchParams]);
  const user = await requireUser(`/app/w/${weddingId}/tamu`);
  const context = UUID.test(weddingId) ? await getWeddingContext(weddingId, user.id) : null;
  if (!context) notFound();

  const t = await getTranslations("guests");
  if (!canView(context, "guests")) {
    return <p className="text-muted-foreground">{t("noAccess")}</p>;
  }

  const q = typeof query.q === "string" ? query.q : "";
  const side = typeof query.pihak === "string" ? query.pihak : "";
  const category = typeof query.kategori === "string" ? query.kategori : "";
  const groupId = typeof query.grup === "string" && UUID.test(query.grup) ? query.grup : "";

  const data = await getGuestsPageData(weddingId, { q, side, category, groupId });
  if (!data) notFound();

  const editable = canEdit(context, "guests");
  const quotaSummary = summarizeSideQuotas(data.allGuestsForQuota, data.quotas);
  const groupNames = new Map(data.groups.map((g) => [g.id, g.name]));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-extrabold">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("lead")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/app/w/${weddingId}/tamu/grup`}
            className={buttonVariants({ variant: "outline" })}
          >
            {t("groupsLink")}
          </Link>
          {editable ? (
            <Link
              href={`/app/w/${weddingId}/tamu/impor`}
              className={buttonVariants({ variant: "default" })}
            >
              {t("importLink")}
            </Link>
          ) : null}
        </div>
      </header>

      <section aria-label={t("quota.title")} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-line bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">{t("quota.total")}</p>
          <p className="mt-1 font-heading text-xl font-extrabold tabular-nums">
            {t("paxCount", { pax: quotaSummary.totalPax })}
          </p>
          <p className="text-xs text-muted-foreground">
            {t("count", { count: quotaSummary.totalRows })}
          </p>
        </div>

        {(["groom", "bride"] as const).map((sideKey) => {
          const item = quotaSummary[sideKey];
          return (
            <div
              key={sideKey}
              className={`rounded-xl border p-4 ${item.over ? "border-late bg-late/5" : "border-line bg-card"}`}
            >
              <p className="text-xs font-medium text-muted-foreground">{t(`quota.${sideKey}`)}</p>
              <p className="mt-1 font-semibold tabular-nums">
                {item.quota !== null
                  ? t("quota.usedOf", { pax: item.pax, quota: item.quota })
                  : t("quota.noQuota", { pax: item.pax })}
              </p>
              {item.over && item.quota !== null ? (
                <p role="alert" className="mt-1 text-xs font-semibold text-late">
                  {t("quota.overWarning", { diff: item.pax - item.quota })}
                </p>
              ) : null}
            </div>
          );
        })}

        <div className="rounded-xl border border-line bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">{t("quota.both")}</p>
          <p className="mt-1 font-semibold tabular-nums">
            {t("paxCount", { pax: quotaSummary.both.pax })}
          </p>
          <p className="text-xs text-muted-foreground">
            {t("count", { count: quotaSummary.both.rows })}
          </p>
        </div>
      </section>

      <form
        method="get"
        aria-label={t("filters.label")}
        className="grid gap-3 rounded-xl border border-line bg-card p-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder={t("filters.searchPlaceholder")}
          aria-label={t("filters.searchPlaceholder")}
          className="h-11 rounded-lg border border-input bg-background px-3 text-sm"
        />
        <select
          name="pihak"
          defaultValue={side}
          aria-label={t("form.side")}
          className="h-11 rounded-lg border border-input bg-background px-3 text-sm"
        >
          <option value="">{t("filters.allSides")}</option>
          {GUEST_SIDES.map((s) => (
            <option key={s} value={s}>
              {t(`sides.${s}`)}
            </option>
          ))}
        </select>
        <select
          name="kategori"
          defaultValue={category}
          aria-label={t("form.category")}
          className="h-11 rounded-lg border border-input bg-background px-3 text-sm"
        >
          <option value="">{t("filters.allCategories")}</option>
          {GUEST_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {t(`categories.${c}`)}
            </option>
          ))}
        </select>
        <select
          name="grup"
          defaultValue={groupId}
          aria-label={t("form.group")}
          className="h-11 rounded-lg border border-input bg-background px-3 text-sm"
        >
          <option value="">{t("filters.allGroups")}</option>
          {data.groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
        <button type="submit" className={buttonVariants({ variant: "secondary" })}>
          {t("filters.apply")}
        </button>
      </form>

      {editable ? (
        <AddGuestForm weddingId={weddingId} groups={data.groups} sessions={data.sessions} />
      ) : null}

      <p className="text-sm text-muted-foreground">{t("count", { count: data.guests.length })}</p>

      {data.guests.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-6 text-center text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {data.guests.map((guest) => (
            <GuestRowCard
              key={guest.id}
              weddingId={weddingId}
              guest={guest}
              groupName={guest.groupId ? (groupNames.get(guest.groupId) ?? null) : null}
              groups={data.groups}
              sessions={data.sessions}
              canEdit={editable}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
