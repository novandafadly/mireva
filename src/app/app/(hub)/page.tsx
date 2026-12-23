import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, Plus } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/features/auth/session";
import { daysUntil } from "@/lib/dates";
import { listMyWeddings } from "@/features/weddings/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("weddings.list");
  return { title: t("title") };
}

export default async function WeddingsPage({ searchParams }: PageProps<"/app">) {
  const user = await requireUser("/app");
  const [params, weddings, t, format] = await Promise.all([
    searchParams,
    listMyWeddings(user.id),
    getTranslations("weddings.list"),
    getFormatter(),
  ]);

  if (weddings.length === 1 && params.daftar !== "1") {
    redirect(`/app/w/${weddings[0]!.id}/dasbor`);
  }

  const now = new Date();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-4xl leading-tight font-normal tracking-[-0.02em]">
          {t("title")}
        </h1>
        <Link href="/app/baru" className={buttonVariants()}>
          <Plus aria-hidden="true" className="size-4" strokeWidth={1.6} />
          {t("create")}
        </Link>
      </div>

      {weddings.length === 0 ? (
        <p className="text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className="grid items-start gap-5 md:grid-cols-[repeat(auto-fit,minmax(min(26rem,100%),1fr))]">
          {weddings.map((wedding) => {
            const days = wedding.dateStart
              ? daysUntil(wedding.dateStart, now, wedding.timezone)
              : null;
            return (
              <li key={wedding.id}>
                <Link
                  href={`/app/w/${wedding.id}/dasbor`}
                  className="flex items-start justify-between gap-4 rounded-3xl border border-border bg-card p-6 shadow-card transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex min-w-0 flex-col items-start gap-2.5">
                    <span className="font-heading text-2xl leading-snug font-normal tracking-[-0.015em]">
                      {wedding.displayName}
                    </span>
                    <span className="inline-flex h-7 items-center rounded-full bg-muted px-3 text-xs font-semibold text-foreground">
                      {t(wedding.role === "owner" ? "roleOwner" : "roleCollaborator")}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                      <CalendarDays aria-hidden="true" className="size-4" strokeWidth={1.5} />
                      {wedding.dateStart
                        ? format.dateTime(new Date(`${wedding.dateStart}T00:00:00Z`), {
                            dateStyle: "long",
                            timeZone: "UTC",
                          })
                        : t("dateUnset")}
                    </span>
                    {wedding.status === "archived" ? (
                      <span className="text-xs text-muted-foreground">{t("archived")}</span>
                    ) : null}
                  </span>
                  {days !== null && days >= 0 ? (
                    <span className="shrink-0 rounded-2xl bg-lime px-3.5 py-2 text-right text-foreground">
                      <span className="block font-heading text-3xl leading-none font-normal whitespace-nowrap tabular-nums">
                        {days}
                      </span>
                      <span className="text-[11px] font-semibold">{t("daysLeft")}</span>
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
