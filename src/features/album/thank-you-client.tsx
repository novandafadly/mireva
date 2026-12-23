"use client";

import { useActionState, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { fieldClass } from "@/components/form-styles";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createThankYou,
  deleteThankYou,
  markThankYouSent,
  type AlbumActionState,
  type AlbumError,
} from "./actions";
import type { ThankYou } from "./queries";
import { whatsappLink } from "./schema";

function Row({
  weddingId,
  item,
  editable,
}: {
  weddingId: string;
  item: ThankYou;
  editable: boolean;
}) {
  const t = useTranslations("thankYou");
  const [error, setError] = useState<AlbumError | null>(null);
  const [pending, startTransition] = useTransition();
  const link = whatsappLink(item.phone, item.message);

  function run(task: () => Promise<AlbumActionState>) {
    setError(null);
    startTransition(async () => {
      const result = await task();
      if (result.error) setError(result.error);
    });
  }

  return (
    <li className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5 shadow-card">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">{item.recipientName}</h3>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            item.sentAt ? "bg-ok-wash text-ok" : "bg-muted text-muted-foreground"
          }`}
        >
          {item.sentAt ? t("sent") : t("notSent")}
        </span>
      </div>
      <p className="text-sm whitespace-pre-line text-muted-foreground">{item.message}</p>
      <div className="flex flex-wrap items-center gap-2">
        {link ? (
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "default", size: "sm" })}
          >
            {t("openWhatsapp")}
          </a>
        ) : (
          <span className="text-xs text-muted-foreground">{t("noPhone")}</span>
        )}
        {editable ? (
          <>
            {!item.sentAt ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pending}
                onClick={() => run(() => markThankYouSent(weddingId, item.id))}
              >
                {t("markSent")}
              </Button>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={pending}
              onClick={() => {
                if (window.confirm(t("confirmDelete")))
                  run(() => deleteThankYou(weddingId, item.id));
              }}
            >
              {t("delete")}
            </Button>
          </>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-sm font-semibold text-late">
          {t(`errors.${error}`)}
        </p>
      ) : null}
    </li>
  );
}

export function ThankYouWorkspace({
  weddingId,
  items,
  guests,
  editable,
}: {
  weddingId: string;
  items: ThankYou[];
  guests: { id: string; name: string }[];
  editable: boolean;
}) {
  const t = useTranslations("thankYou");
  const [state, action, pending] = useActionState<AlbumActionState, FormData>(
    createThankYou.bind(null, weddingId),
    {},
  );
  const [name, setName] = useState("");

  return (
    <div className="flex flex-col gap-6">
      {editable ? (
        <form
          action={action}
          className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-6 shadow-card"
        >
          {guests.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="ty-guest" className="text-sm font-medium">
                {t("guest")}
              </label>
              <select
                id="ty-guest"
                name="guestId"
                className={`${fieldClass} h-12`}
                onChange={(event) => {
                  const guest = guests.find((g) => g.id === event.target.value);
                  if (guest) setName(guest.name);
                }}
              >
                <option value="">{t("noGuest")}</option>
                {guests.map((guest) => (
                  <option key={guest.id} value={guest.id}>
                    {guest.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ty-name" className="text-sm font-medium">
              {t("recipient")}
            </label>
            <Input
              id="ty-name"
              name="recipientName"
              required
              maxLength={120}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ty-message" className="text-sm font-medium">
              {t("message")}
            </label>
            <textarea
              id="ty-message"
              name="message"
              required
              maxLength={1000}
              rows={4}
              defaultValue={t("template")}
              className={`${fieldClass} py-3 text-sm`}
            />
          </div>
          <Button type="submit" disabled={pending} className="sm:self-start">
            {t("add")}
          </Button>
          {state.error ? (
            <p role="alert" className="text-sm font-semibold text-late">
              {t(`errors.${state.error}`)}
            </p>
          ) : null}
        </form>
      ) : (
        <p className="text-sm text-muted-foreground">{t("viewOnly")}</p>
      )}
      {items.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-border bg-card/60 p-8 text-center text-sm text-muted-foreground">
          {t("empty")}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <Row key={item.id} weddingId={weddingId} item={item} editable={editable} />
          ))}
        </ul>
      )}
    </div>
  );
}
