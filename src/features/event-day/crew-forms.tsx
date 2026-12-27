"use client";

import { useActionState, useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createCrewAccessLink,
  revokeCrewAccess,
  revokeCrewDevice,
  type EventDayActionState,
} from "./actions";
import type { CrewAccessItem } from "./queries";

function formatLocalTimestamp(iso: string, timezone: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      timeZone: timezone,
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16).replace("T", " ");
  }
}

export function CreateCrewAccessForm({ weddingId, origin }: { weddingId: string; origin: string }) {
  const t = useTranslations("eventDay");
  const [copied, setCopied] = useState(false);
  const [state, action, pending] = useActionState<EventDayActionState, FormData>(
    createCrewAccessLink.bind(null, weddingId),
    {},
  );

  const createdUrl = state.created ? `${origin}/crew/${state.created.token}` : "";
  const shareText = state.created
    ? t("crew.whatsappMessage", {
        label: state.created.label,
        url: createdUrl,
        pin: state.created.pin,
      })
    : "";

  async function copyBundle() {
    if (!shareText) return;
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Abaikan jika clipboard ditolak.
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card">
      <h2 className="font-heading text-2xl leading-none font-normal tracking-[-0.015em]">
        {t("crew.createTitle")}
      </h2>
      <form action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex flex-1 flex-col gap-1.5">
          <Label htmlFor="crew-access-label">{t("crew.labelField")}</Label>
          <Input
            id="crew-access-label"
            name="label"
            required
            maxLength={80}
            placeholder={t("crew.labelPlaceholder")}
          />
        </div>
        <Button type="submit" disabled={pending}>
          {t("crew.createSubmit")}
        </Button>
      </form>

      {state.error && state.error !== "alreadyCheckedIn" ? (
        <p role="alert" className="text-sm font-semibold text-soon">
          {t(`errors.${state.error}`)}
        </p>
      ) : null}

      {state.created ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-lime/70 bg-ok-wash/60 p-5 text-sm">
          <p className="font-semibold text-ok">{t("crew.createdOnceNotice")}</p>
          <p>
            <strong>{t("crew.linkLabel")}:</strong> <code className="break-all">{createdUrl}</code>
          </p>
          <p>
            <strong>{t("crew.pinLabel")}:</strong>{" "}
            <code className="text-base font-bold tracking-widest">{state.created.pin}</code>
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button type="button" variant="outline" size="sm" onClick={() => void copyBundle()}>
              {copied ? (
                <Check className="mr-1.5 size-3.5" aria-hidden="true" />
              ) : (
                <Copy className="mr-1.5 size-3.5" aria-hidden="true" />
              )}
              {copied ? t("crew.copiedBundle") : t("crew.copyBundle")}
            </Button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "default", size: "sm" })}
            >
              <Share2 className="mr-1.5 size-3.5" aria-hidden="true" />
              {t("crew.shareWhatsapp")}
            </a>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function CrewAccessRow({
  weddingId,
  item,
  canEdit,
  nowIso,
  timezone,
}: {
  weddingId: string;
  item: CrewAccessItem;
  canEdit: boolean;
  nowIso: string;
  timezone: string;
}) {
  const t = useTranslations("eventDay");
  const [, revokeAction, revoking] = useActionState<EventDayActionState>(
    revokeCrewAccess.bind(null, weddingId, item.id),
    {},
  );
  const isLocked = item.lockedUntil != null && Date.parse(item.lockedUntil) > Date.parse(nowIso);

  return (
    <li className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-6 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{item.label}</h3>
            {isLocked && item.lockedUntil ? (
              <span className="rounded-full bg-soon-wash px-2.5 py-0.5 text-xs font-semibold text-soon">
                {t("crew.lockedUntil", {
                  time: formatLocalTimestamp(item.lockedUntil, timezone),
                })}
              </span>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">
            {item.revokedAt
              ? t("crew.revoked")
              : t("crew.expiresAt", { date: item.expiresAt.slice(0, 10) })}
          </p>
        </div>
        {canEdit && !item.revokedAt ? (
          <form
            action={revokeAction}
            onSubmit={(event) => {
              if (!window.confirm(t("crew.revokeLinkConfirm"))) event.preventDefault();
            }}
          >
            <Button type="submit" variant="outline" size="sm" disabled={revoking}>
              {t("crew.revokeLink")}
            </Button>
          </form>
        ) : null}
      </div>

      {item.devices.length > 0 ? (
        <ul className="flex flex-col gap-2 border-t border-line-2 pt-3">
          {item.devices.map((device) => (
            <CrewDeviceRow
              key={device.id}
              weddingId={weddingId}
              device={device}
              canEdit={canEdit}
              timezone={timezone}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function CrewDeviceRow({
  weddingId,
  device,
  canEdit,
  timezone,
}: {
  weddingId: string;
  device: CrewAccessItem["devices"][number];
  canEdit: boolean;
  timezone: string;
}) {
  const t = useTranslations("eventDay");
  const [, revokeAction, revoking] = useActionState<EventDayActionState>(
    revokeCrewDevice.bind(null, weddingId, device.id),
    {},
  );
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{device.deviceName}</span>
        <span className="text-xs text-muted-foreground">
          ({device.revokedAt ? t("crew.revoked") : t("crew.activeDevice")})
        </span>
        <span className="text-xs text-muted-foreground">
          · {t("crew.lastSeen", { time: formatLocalTimestamp(device.lastSeenAt, timezone) })}
        </span>
      </div>
      {canEdit && !device.revokedAt ? (
        <form
          action={revokeAction}
          onSubmit={(event) => {
            if (!window.confirm(t("crew.revokeDeviceConfirm"))) event.preventDefault();
          }}
        >
          <Button type="submit" variant="ghost" size="sm" disabled={revoking}>
            {t("crew.revokeDevice")}
          </Button>
        </form>
      ) : null}
    </li>
  );
}
