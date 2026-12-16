"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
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
      <Button type="submit" variant="ghost" disabled={pending}>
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
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span
          aria-hidden="true"
          className={`size-2.5 rounded-full ${connected ? "bg-primary" : "bg-muted-foreground"}`}
        />
        <span>{connected ? t("realtimeConnected") : t("realtimeConnecting")}</span>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-line bg-card p-4">
          <p className="text-xs text-muted-foreground">{t("stats.checkedInGuests")}</p>
          <p className="mt-1 font-heading text-3xl font-extrabold tabular-nums">
            {activeCheckins.length}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-card p-4">
          <p className="text-xs text-muted-foreground">{t("stats.checkedInPax")}</p>
          <p className="mt-1 font-heading text-3xl font-extrabold tabular-nums">
            {totalCheckedInPax}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-card p-4">
          <p className="text-xs text-muted-foreground">{t("stats.rsvpPax")}</p>
          <p className="mt-1 font-heading text-3xl font-extrabold tabular-nums">
            {initial.rsvpAttendingPax}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-card p-4">
          <p className="text-xs text-muted-foreground">{t("stats.overQuota")}</p>
          <p className="mt-1 font-heading text-3xl font-extrabold tabular-nums">{overQuotaCount}</p>
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-xl border border-line bg-card p-5">
        <h2 className="font-heading text-lg font-extrabold">{t("feedTitle")}</h2>
        {initial.checkins.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("feedEmpty")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {initial.checkins.map((item) => {
              const over = item.paxActual > item.paxQuota;
              return (
                <li
                  key={item.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-background px-4 py-3 text-sm ${
                    item.voidedAt ? "opacity-50 line-through" : ""
                  }`}
                >
                  <div>
                    <span className="font-semibold">{item.guestName}</span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      {item.sessionName} · {item.paxActual} pax ({t(`methods.${item.method}`)})
                    </span>
                    {over && !item.voidedAt ? (
                      <span className="ml-2 rounded-full bg-soon/15 px-2 py-0.5 text-xs font-semibold text-soon">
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
