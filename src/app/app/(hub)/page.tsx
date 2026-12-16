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
        <h1 className="font-heading text-3xl leading-tight font-extrabold">{t("title")}</h1>
        <Link href="/app/baru" className={buttonVariants()}>
          <Plus aria-hidden="true" className="size-5" strokeWidth={1.5} />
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
                  className="flex items-start justify-between gap-3 rounded-2xl border bg-card p-5 shadow-card outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="flex min-w-0 flex-col items-start gap-2">
                    <span className="font-heading text-lg leading-snug font-extrabold">
                      {wedding.displayName}
                    </span>
                    <span className="inline-flex h-7 items-center rounded-lg bg-muted px-2 font-semibold">
                      {t(wedding.role === "owner" ? "roleOwner" : "roleCollaborator")}
                    </span>
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <CalendarDays aria-hidden="true" className="size-4" strokeWidth={1.5} />
                      {wedding.dateStart
                        ? format.dateTime(new Date(`${wedding.dateStart}T00:00:00Z`), {
                            dateStyle: "long",
                            timeZone: "UTC",
                          })
                        : t("dateUnset")}
                    </span>
                    {wedding.status === "archived" ? (
                      <span className="text-muted-foreground">{t("archived")}</span>
                    ) : null}
                  </span>
                  {days !== null && days >= 0 ? (
                    <span className="shrink-0 text-right">
                      <span className="block font-heading text-3xl leading-tight font-extrabold whitespace-nowrap text-rose">
                        {days}
                      </span>
                      <span className="text-muted-foreground">{t("daysLeft")}</span>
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
