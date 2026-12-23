"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createCrewAccessLink,
  revokeCrewAccess,
  revokeCrewDevice,
  type EventDayActionState,
} from "./actions";
import type { CrewAccessItem } from "./queries";

export function CreateCrewAccessForm({ weddingId, origin }: { weddingId: string; origin: string }) {
  const t = useTranslations("eventDay");
  const [state, action, pending] = useActionState<EventDayActionState, FormData>(
    createCrewAccessLink.bind(null, weddingId),
    {},
  );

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

      {state.error ? (
        <p role="alert" className="text-sm font-semibold text-soon">
          {t(`errors.${state.error}`)}
        </p>
      ) : null}

      {state.created ? (
        <div className="flex flex-col gap-2 rounded-2xl border border-primary bg-primary/5 p-5 text-sm">
          <p className="font-semibold text-brand-text">{t("crew.createdOnceNotice")}</p>
          <p>
            <strong>{t("crew.linkLabel")}:</strong>{" "}
            <code className="break-all">
              {origin}/crew/{state.created.token}
            </code>
          </p>
          <p>
            <strong>{t("crew.pinLabel")}:</strong>{" "}
            <code className="text-base font-bold tracking-widest">{state.created.pin}</code>
          </p>
        </div>
      ) : null}
    </div>
  );
}

export function CrewAccessRow({
  weddingId,
  item,
  canEdit,
}: {
  weddingId: string;
  item: CrewAccessItem;
  canEdit: boolean;
}) {
  const t = useTranslations("eventDay");
  const [, revokeAction, revoking] = useActionState<EventDayActionState>(
    revokeCrewAccess.bind(null, weddingId, item.id),
    {},
  );

  return (
    <li className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-6 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">{item.label}</h3>
          <p className="text-xs text-muted-foreground">
            {item.revokedAt
              ? t("crew.revoked")
              : t("crew.expiresAt", { date: item.expiresAt.slice(0, 10) })}
          </p>
        </div>
        {canEdit && !item.revokedAt ? (
          <form action={revokeAction}>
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
}: {
  weddingId: string;
  device: CrewAccessItem["devices"][number];
  canEdit: boolean;
}) {
  const t = useTranslations("eventDay");
  const [, revokeAction, revoking] = useActionState<EventDayActionState>(
    revokeCrewDevice.bind(null, weddingId, device.id),
    {},
  );
  return (
    <li className="flex items-center justify-between gap-2 text-sm">
      <span>
        {device.deviceName}{" "}
        <span className="text-xs text-muted-foreground">
          ({device.revokedAt ? t("crew.revoked") : t("crew.activeDevice")})
        </span>
      </span>
      {canEdit && !device.revokedAt ? (
        <form action={revokeAction}>
          <Button type="submit" variant="ghost" size="sm" disabled={revoking}>
            {t("crew.revokeDevice")}
          </Button>
        </form>
      ) : null}
    </li>
  );
}
