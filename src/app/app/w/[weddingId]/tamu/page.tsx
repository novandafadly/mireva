import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BotanicalFlourish } from "@/components/botanical-flourish";
import { fieldClass } from "@/components/form-styles";
import { GuestQuotaForm } from "@/features/guests/quota-form";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/features/auth/session";
import { AddGuestForm, BulkSessionsForm, GuestRowCard } from "@/features/guests/guest-forms";
import { getGuestsPageData } from "@/features/guests/queries";
import { isAwaitingRsvp } from "@/features/guests/rsvp-filter";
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

  const awaiting = query.jawaban === "belum";

  const data = await getGuestsPageData(weddingId, { q, side, category, groupId });
  if (!data) notFound();
  const guests = awaiting ? data.guests.filter((g) => isAwaitingRsvp(g.status)) : data.guests;

  const editable = canEdit(context, "guests");
  const quotaSummary = summarizeSideQuotas(data.allGuestsForQuota, data.quotas);
  const groupNames = new Map(data.groups.map((g) => [g.id, g.name]));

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

      <section
        aria-label={t("quota.title")}
        className="relative overflow-hidden rounded-3xl bg-nav p-6 text-nav-text shadow-card md:p-7"
      >
        <BotanicalFlourish className="absolute -right-8 -bottom-6 h-44 w-60 text-nav-label/60" />
        <dl className="relative grid grid-cols-2 gap-6 lg:grid-cols-4 lg:gap-0">
          <div className="lg:pr-6">
            <dt className="text-xs text-nav-label">{t("quota.total")}</dt>
            <dd className="mt-1 text-2xl leading-none font-bold text-lime tabular-nums md:text-3xl">
              {t("paxCount", { pax: quotaSummary.totalPax })}
            </dd>
            <p className="mt-1.5 text-xs text-nav-label">
              {t("count", { count: quotaSummary.totalRows })}
            </p>
          </div>

          {(["groom", "bride"] as const).map((sideKey) => {
            const item = quotaSummary[sideKey];
            return (
              <div key={sideKey} className="lg:border-l lg:border-nav-text/15 lg:px-6">
                <dt className="text-xs text-nav-label">{t(`quota.${sideKey}`)}</dt>
                <dd
                  className={`mt-1 text-xl leading-tight font-bold tabular-nums md:text-2xl ${
                    item.over ? "text-late-wash" : "text-white"
                  }`}
                >
                  {item.quota !== null
                    ? t("quota.usedOf", { pax: item.pax, quota: item.quota })
                    : t("quota.noQuota", { pax: item.pax })}
                </dd>
                {item.over && item.quota !== null ? (
                  <p role="alert" className="mt-1.5 text-xs font-semibold text-late-wash">
                    {t("quota.overWarning", { diff: item.pax - item.quota })}
                  </p>
                ) : null}
              </div>
            );
          })}

          <div className="lg:border-l lg:border-nav-text/15 lg:pl-6">
            <dt className="text-xs text-nav-label">{t("quota.both")}</dt>
            <dd className="mt-1 text-xl leading-tight font-bold text-white tabular-nums md:text-2xl">
              {t("paxCount", { pax: quotaSummary.both.pax })}
            </dd>
            <p className="mt-1.5 text-xs text-nav-label">
              {t("count", { count: quotaSummary.both.rows })}
            </p>
          </div>
        </dl>
      </section>

      {context.role === "owner" && context.status === "active" ? (
        <GuestQuotaForm
          weddingId={weddingId}
          groomQuota={data.quotas.groom}
          brideQuota={data.quotas.bride}
        />
      ) : null}

      <form
        method="get"
        aria-label={t("filters.label")}
        className="grid gap-3 rounded-3xl border border-border bg-card p-5 shadow-card sm:grid-cols-2 lg:grid-cols-6"
      >
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder={t("filters.searchPlaceholder")}
          aria-label={t("filters.searchPlaceholder")}
          className={`${fieldClass} h-12`}
        />
        <select
          name="pihak"
          defaultValue={side}
          aria-label={t("form.side")}
          className={`${fieldClass} h-12`}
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
          className={`${fieldClass} h-12`}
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
          className={`${fieldClass} h-12`}
        >
          <option value="">{t("filters.allGroups")}</option>
          {data.groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
        <select
          name="jawaban"
          defaultValue={awaiting ? "belum" : ""}
          aria-label={t("filters.awaitingAnswer")}
          className={`${fieldClass} h-12`}
        >
          <option value="">{t("filters.allAnswers")}</option>
          <option value="belum">{t("filters.awaitingAnswer")}</option>
        </select>
        <button type="submit" className={buttonVariants({ variant: "secondary" })}>
          {t("filters.apply")}
        </button>
      </form>

      {editable ? (
        <AddGuestForm weddingId={weddingId} groups={data.groups} sessions={data.sessions} />
      ) : null}

      {editable && data.sessions.length > 1 && data.guests.length > 0 ? (
        <BulkSessionsForm
          weddingId={weddingId}
          guestIds={data.guests.map((guest) => guest.id)}
          sessions={data.sessions}
        />
      ) : null}

      <p className="text-sm text-muted-foreground">{t("count", { count: guests.length })}</p>

      {guests.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-border bg-card/60 p-8 text-center text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {guests.map((guest) => (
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
