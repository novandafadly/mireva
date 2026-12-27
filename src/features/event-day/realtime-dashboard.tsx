"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { BotanicalFlourish } from "@/components/botanical-flourish";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { recordManualCheckin, voidCheckin, type EventDayActionState } from "./actions";
import { startFallbackRefresh } from "./fallback-refresh";
import type { EventDayDashboardData } from "./queries";
import { submitWithoutReset } from "@/lib/form-submit";
import { createThrottledRefresh } from "@/lib/throttle";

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
      {state.error && state.error !== "alreadyCheckedIn" ? (
        <span role="alert" className="ml-2 text-xs text-soon">
          {t(`errors.${state.error}`)}
        </span>
      ) : null}
    </form>
  );
}

function ManualCheckinForm({
  weddingId,
  guests,
  sessions,
}: {
  weddingId: string;
  guests: EventDayDashboardData["guests"];
  sessions: EventDayDashboardData["sessions"];
}) {
  const t = useTranslations("eventDay");
  const [state, action, pending] = useActionState<EventDayActionState, FormData>(
    recordManualCheckin.bind(null, weddingId),
    {},
  );
  // Tamu dikosongkan setelah tiap check-in (tidak melompat ke pilihan pertama); sesi bertahan.
  const [selectedGuestId, setSelectedGuestId] = useState("");
  const [pax, setPax] = useState(1);
  const [seenState, setSeenState] = useState(state);
  if (seenState !== state) {
    setSeenState(state);
    if (state.saved) {
      setSelectedGuestId("");
      setPax(1);
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-6 shadow-card">
      <h2 className="font-heading text-2xl leading-none font-normal tracking-[-0.015em]">
        {t("manualCheckin.title")}
      </h2>
      <form
        onSubmit={submitWithoutReset(action)}
        className="grid gap-3 sm:grid-cols-[1fr_1fr_7rem_auto] sm:items-end"
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="manual-checkin-guest">{t("manualCheckin.guestLabel")}</Label>
          <select
            id="manual-checkin-guest"
            name="guestId"
            required
            value={selectedGuestId}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedGuestId(id);
              const found = guests.find((g) => g.id === id);
              if (found) setPax(found.paxQuota);
            }}
            className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
          >
            <option value="" disabled>
              {t("manualCheckin.guestPlaceholder")}
            </option>
            {guests.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
                {g.category === "vip" ? " (VIP)" : ""} — {g.paxQuota} pax
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="manual-checkin-session">{t("manualCheckin.sessionLabel")}</Label>
          <select
            id="manual-checkin-session"
            name="eventSessionId"
            required
            defaultValue={sessions[0]?.id ?? ""}
            className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
          >
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="manual-checkin-pax">{t("manualCheckin.paxLabel")}</Label>
          <Input
            id="manual-checkin-pax"
            name="paxActual"
            type="number"
            min={1}
            max={50}
            required
            value={pax}
            onChange={(e) => setPax(Math.max(1, Number(e.target.value) || 1))}
          />
        </div>
        <Button type="submit" disabled={pending}>
          {t("manualCheckin.submit")}
        </Button>
      </form>
      {state.saved ? (
        <p role="status" className="text-sm font-semibold text-ok">
          {t("manualCheckin.saved")}
        </p>
      ) : null}
      {state.error ? (
        <p role="alert" className="text-sm font-semibold text-soon">
          {state.error === "alreadyCheckedIn"
            ? t("manualCheckin.alreadyCheckedIn")
            : t(`errors.${state.error}`)}
        </p>
      ) : null}
    </section>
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
  canEdit = false,
}: {
  weddingId: string;
  initial: EventDayDashboardData;
  isOwner: boolean;
  canEdit?: boolean;
}) {
  const t = useTranslations("eventDay");
  const router = useRouter();
  const [connected, setConnected] = useState(false);
  const [sessionFilter, setSessionFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const supabase = createClient();
    // Banyak check-in sekaligus tidak boleh memicu refresh server berulang: gabung per 3 detik.
    const refresh = createThrottledRefresh(() => router.refresh(), 3000);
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
        () => refresh.trigger(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "rsvps",
          filter: `wedding_id=eq.${weddingId}`,
        },
        () => refresh.trigger(),
      )
      .subscribe((status) => {
        setConnected(status === "SUBSCRIBED");
      });

    return () => {
      refresh.cancel();
      void supabase.removeChannel(channel);
    };
  }, [weddingId, router]);

  // Realtime putus atau belum tersambung: muat ulang berkala agar angka tidak membeku.
  useEffect(() => {
    if (connected) return;
    return startFallbackRefresh(() => router.refresh());
  }, [connected, router]);

  const filteredCheckins = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return initial.checkins.filter((item) => {
      if (sessionFilter !== "all" && item.eventSessionId !== sessionFilter) return false;
      if (q && !item.guestName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [initial.checkins, sessionFilter, searchQuery]);

  const { checkedInGuests, checkedInPax, overQuotaCount, perSession } = initial.summary;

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
              {checkedInGuests}
            </dd>
          </div>
          <div className="lg:border-l lg:border-nav-text/15 lg:px-6">
            <dt className="text-xs text-nav-label">{t("stats.checkedInPax")}</dt>
            <dd className="mt-1 text-3xl leading-none font-bold text-lime tabular-nums md:text-4xl">
              {checkedInPax}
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
        {perSession.length > 1 ? (
          <ul
            aria-label={t("stats.perSessionLabel")}
            className="relative mt-5 flex flex-wrap gap-x-5 gap-y-1 border-t border-nav-text/15 pt-4 text-xs text-nav-label"
          >
            {perSession.map((item) => (
              <li key={item.sessionId}>
                <span className="font-semibold text-nav-text">{item.name}</span>
                {": "}
                {t("stats.perSessionValue", { guests: item.guests, pax: item.pax })}
              </li>
            ))}
          </ul>
        ) : null}
        <p className="relative mt-3 text-xs text-nav-label">{t("stats.uniqueNote")}</p>
      </section>

      {canEdit && initial.guests.length > 0 && initial.sessions.length > 0 ? (
        <ManualCheckinForm
          weddingId={weddingId}
          guests={initial.guests}
          sessions={initial.sessions}
        />
      ) : null}

      <section className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-heading text-3xl leading-none font-normal tracking-[-0.015em]">
            {t("feedTitle")}
          </h2>
          {initial.checkins.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label={t("manualCheckin.sessionLabel")}
                value={sessionFilter}
                onChange={(e) => setSessionFilter(e.target.value)}
                className="h-9 rounded-full border border-input bg-background px-3 text-xs font-medium"
              >
                <option value="all">{t("filterAllSessions")}</option>
                {initial.sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <Input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("filterSearchPlaceholder")}
                aria-label={t("filterSearchPlaceholder")}
                className="h-9 w-52 rounded-full px-3 text-xs"
              />
            </div>
          ) : null}
        </div>
        {initial.checkins.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("feedEmpty")}</p>
        ) : filteredCheckins.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("feedNoMatch")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {filteredCheckins.map((item) => {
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
                    {item.guestCategory === "vip" ? (
                      <span className="rounded-full bg-nav px-2 py-0.5 text-[11px] font-bold text-lime">
                        {t("vipBadge")}
                      </span>
                    ) : null}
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
