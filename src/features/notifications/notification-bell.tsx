"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Bell, Check, CheckCheck, CreditCard, Info, ListChecks } from "lucide-react";
import type { WeddingTimezone } from "@/lib/dates";
import { markAllNotificationsRead, markNotificationRead } from "./actions";
import { formatNotificationTimestamp, type NotificationKind } from "./helpers";
import type { InAppNotification } from "./queries";

function KindIcon({ kind }: { kind: NotificationKind }) {
  switch (kind) {
    case "payment_due":
      return <CreditCard aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.6} />;
    case "checklist_due":
    case "assignment_digest":
      return <ListChecks aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.6} />;
    case "system":
      return <Info aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.6} />;
  }
}

/**
 * Pusat notifikasi in-app (lonceng header): menampilkan pengingat jatuh tempo H-3
 * dan tugas yang ditugaskan, lengkap dengan badge belum dibaca & aksi tandai dibaca.
 */
export function NotificationBell({
  weddingId,
  initialItems,
  initialUnreadCount,
  timezone,
}: {
  weddingId: string;
  initialItems: InAppNotification[];
  initialUnreadCount: number;
  timezone: WeddingTimezone;
}) {
  const [open, setOpen] = useState(false);
  const [readOverrides, setReadOverrides] = useState<Record<string, string>>({});
  const [markedAll, setMarkedAll] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const containerRef = useRef<HTMLDivElement | null>(null);

  const items = useMemo(
    () =>
      initialItems.map((item) => {
        if (item.readAt) return item;
        const override = readOverrides[item.id];
        if (override) return { ...item, readAt: override };
        if (markedAll) return { ...item, readAt: item.createdAt };
        return item;
      }),
    [initialItems, readOverrides, markedAll],
  );

  const unreadCount = useMemo(() => {
    if (markedAll) return 0;
    const newlyRead = initialItems.filter(
      (item) => item.readAt === null && Boolean(readOverrides[item.id]),
    ).length;
    return Math.max(0, initialUnreadCount - newlyRead);
  }, [initialItems, initialUnreadCount, readOverrides, markedAll]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    function onPointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, [open]);

  function handleMarkRead(id: string) {
    const target = items.find((item) => item.id === id);
    if (!target || target.readAt) return;
    const nowIso = new Date().toISOString();
    setErrorMsg(null);
    setReadOverrides((current) => ({ ...current, [id]: nowIso }));

    startTransition(async () => {
      const result = await markNotificationRead(weddingId, id);
      if (result.error) {
        setReadOverrides((current) => {
          const next = { ...current };
          delete next[id];
          return next;
        });
        setErrorMsg("Gagal memperbarui status notifikasi. Coba lagi.");
      }
    });
  }

  function handleMarkAllRead() {
    if (unreadCount === 0) return;
    setErrorMsg(null);
    setMarkedAll(true);

    startTransition(async () => {
      const result = await markAllNotificationsRead(weddingId);
      if (result.error) {
        setMarkedAll(false);
        setErrorMsg("Gagal menandai semua notifikasi. Coba lagi.");
      }
    });
  }

  const label = unreadCount > 0 ? `Notifikasi (${unreadCount} belum dibaca)` : "Notifikasi";

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => {
          setErrorMsg(null);
          setOpen((prev) => !prev);
        }}
        className="relative flex size-9 items-center justify-center rounded-full border border-border bg-card text-foreground outline-none hover:border-input focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Bell aria-hidden="true" className="size-4" strokeWidth={1.6} />
        {unreadCount > 0 ? (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 flex min-w-4.5 items-center justify-center rounded-full bg-nav-active px-1 py-0.5 text-[10px] leading-none font-bold text-nav-active-foreground ring-2 ring-background tabular-nums"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Pusat notifikasi"
          className="fixed inset-x-4 top-18 z-50 flex max-h-[75vh] flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-card sm:absolute sm:inset-x-auto sm:top-12 sm:right-0 sm:w-96"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-3.5">
            <div className="flex items-center gap-2">
              <h2 className="font-heading text-xl leading-none font-normal tracking-[-0.015em]">
                Notifikasi
              </h2>
              {unreadCount > 0 ? (
                <span className="rounded-full bg-nav-active px-2 py-0.5 text-[11px] font-semibold text-nav-active-foreground tabular-nums">
                  {unreadCount} baru
                </span>
              ) : null}
            </div>
            {unreadCount > 0 ? (
              <button
                type="button"
                disabled={pending}
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-brand-text hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50"
              >
                <CheckCheck aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
                Tandai semua
              </button>
            ) : null}
          </div>

          {errorMsg ? (
            <p
              role="alert"
              className="border-b border-border bg-muted/60 px-5 py-2 text-xs text-late"
            >
              {errorMsg}
            </p>
          ) : null}

          <div className="flex-1 overflow-y-auto">
            {items.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
                <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <Bell aria-hidden="true" className="size-4" strokeWidth={1.6} />
                </span>
                <p className="text-sm font-medium text-foreground">Belum ada notifikasi</p>
                <p className="text-xs text-muted-foreground">
                  Pengingat pembayaran dan tugas H-3 akan muncul di sini.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border/70">
                {items.map((item) => {
                  const isUnread = item.readAt === null;
                  const timeLabel = formatNotificationTimestamp(item.createdAt, timezone);
                  return (
                    <li
                      key={item.id}
                      className={`flex items-start gap-3 px-5 py-3.5 transition-colors ${
                        isUnread ? "bg-nav-active/15" : "bg-transparent"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full ${
                          isUnread ? "bg-nav text-nav-active" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        <KindIcon kind={item.kind} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <Link
                          href={item.href}
                          onClick={() => {
                            if (isUnread) handleMarkRead(item.id);
                            setOpen(false);
                          }}
                          className="block rounded outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <p
                            className={`text-sm leading-snug ${
                              isUnread
                                ? "font-semibold text-foreground"
                                : "font-medium text-foreground/85"
                            }`}
                          >
                            {item.title}
                          </p>
                          {item.body ? (
                            <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                              {item.body}
                            </p>
                          ) : null}
                          {timeLabel ? (
                            <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                              {timeLabel}
                            </p>
                          ) : null}
                        </Link>
                      </div>
                      {isUnread ? (
                        <button
                          type="button"
                          disabled={pending}
                          aria-label={`Tandai "${item.title}" sudah dibaca`}
                          title="Tandai sudah dibaca"
                          onClick={() => handleMarkRead(item.id)}
                          className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50"
                        >
                          <Check aria-hidden="true" className="size-3.5" strokeWidth={2} />
                        </button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="border-t border-border px-5 py-2.5 text-center">
            <Link
              href={`/app/w/${weddingId}/anggaran/pembayaran`}
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-brand-text underline underline-offset-4 hover:opacity-80"
            >
              Kelola jadwal pembayaran
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
