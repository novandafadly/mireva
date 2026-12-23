"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { BotanicalFlourish } from "@/components/botanical-flourish";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { voidCheckin, type EventDayActionState } from "./actions";
import type { CheckinFeedItem, EventDayDashboardData } from "./queries";

function VoidButton({ weddingId, checkinId }: { weddingId: string; checkinId: string }) {
  const t = useTranslations("eventDay");
  const [state, action, pending] = useActionState<EventDayActionState>(
    voidCheckin.bind(null, weddingId, checkinId),
    {},
  );
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(t("voidConfirm"))) e.preventDefault();
      }}
    >
      <Button type="submit" variant="ghost" size="sm" disabled={pending}>
        {t("voidAction")}
      </Button>
      {state.error ? (
        <span role="alert" className="ml-2 text-xs text-soon">
          {t(`errors.${state.error}`)}
        </span>
      ) : null}
    </form>
  );
}

/**
 * Dasbor owner Hari-H dengan langganan Supabase Realtime memakai sesi RLS user.
 * Setiap perubahan pada `public.checkins` atau `public.rsvps` memicu refresh otomatis.
 */
export function EventDayRealtimeDashboard({
  weddingId,
  initial,
  isOwner,
}: {
  weddingId: string;
  initial: EventDayDashboardData;
  isOwner: boolean;
}) {
  const t = useTranslations("eventDay");
  const router = useRouter();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`event-day-${weddingId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "checkins",
          filter: `wedding_id=eq.${weddingId}`,
        },
        () => router.refresh(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "rsvps",
          filter: `wedding_id=eq.${weddingId}`,
        },
        () => router.refresh(),
      )
      .subscribe((status) => {
        setConnected(status === "SUBSCRIBED");
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [weddingId, router]);

  const activeCheckins: CheckinFeedItem[] = initial.checkins.filter((c) => !c.voidedAt);
  const totalCheckedInPax = activeCheckins.reduce((sum, c) => sum + c.paxActual, 0);
  const overQuotaCount = activeCheckins.filter((c) => c.paxActual > c.paxQuota).length;

  return (
    <div className="flex flex-col gap-6">
      <section className="relative overflow-hidden rounded-3xl bg-nav p-6 text-nav-text shadow-card md:p-7">
        <BotanicalFlourish className="absolute -right-8 -bottom-6 h-44 w-60 text-nav-label/60" />
        <div className="relative mb-5 flex items-center gap-2 text-xs text-nav-label">
          <span
            aria-hidden="true"
            className={`size-2.5 rounded-full ${connected ? "bg-lime" : "bg-nav-label/50"}`}
          />
          <span>{connected ? t("realtimeConnected") : t("realtimeConnecting")}</span>
        </div>
        <dl className="relative grid grid-cols-2 gap-6 lg:grid-cols-4 lg:gap-0">
          <div className="lg:pr-6">
            <dt className="text-xs text-nav-label">{t("stats.checkedInGuests")}</dt>
            <dd className="mt-1 text-3xl leading-none font-bold text-white tabular-nums md:text-4xl">
              {activeCheckins.length}
            </dd>
          </div>
          <div className="lg:border-l lg:border-nav-text/15 lg:px-6">
            <dt className="text-xs text-nav-label">{t("stats.checkedInPax")}</dt>
            <dd className="mt-1 text-3xl leading-none font-bold text-lime tabular-nums md:text-4xl">
              {totalCheckedInPax}
            </dd>
          </div>
          <div className="lg:border-l lg:border-nav-text/15 lg:px-6">
            <dt className="text-xs text-nav-label">{t("stats.rsvpPax")}</dt>
            <dd className="mt-1 text-3xl leading-none font-bold text-white tabular-nums md:text-4xl">
              {initial.rsvpAttendingPax}
            </dd>
          </div>
          <div className="lg:border-l lg:border-nav-text/15 lg:pl-6">
            <dt className="text-xs text-nav-label">{t("stats.overQuota")}</dt>
            <dd
              className={`mt-1 text-3xl leading-none font-bold tabular-nums md:text-4xl ${
                overQuotaCount > 0 ? "text-late-wash" : "text-white"
              }`}
            >
              {overQuotaCount}
            </dd>
          </div>
        </dl>
      </section>

      <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card">
        <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
          {t("feedTitle")}
        </h2>
        {initial.checkins.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("feedEmpty")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {initial.checkins.map((item) => {
              const over = item.paxActual > item.paxQuota;
              return (
                <li
                  key={item.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-background px-4 py-3 text-sm ${
                    item.voidedAt ? "opacity-50 line-through" : ""
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{item.guestName}</span>
                    <span className="text-xs text-muted-foreground">
                      {item.sessionName} · {item.paxActual} pax ({t(`methods.${item.method}`)})
                    </span>
                    {over && !item.voidedAt ? (
                      <span className="rounded-full bg-soon-wash px-2.5 py-0.5 text-xs font-semibold text-soon">
                        {t("overQuotaBadge", { quota: item.paxQuota })}
                      </span>
                    ) : null}
                  </div>
                  {isOwner && !item.voidedAt ? (
                    <VoidButton weddingId={weddingId} checkinId={item.id} />
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
