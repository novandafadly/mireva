"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { fieldClass } from "@/components/form-styles";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createThankYou,
  deleteThankYou,
  importThankYouRecipients,
  setThankYouSentStatus,
  type AlbumActionState,
  type AlbumError,
} from "./actions";
import type { ThankYou } from "./queries";
import {
  filterThankYouMessages,
  interpolateThankYou,
  whatsappLink,
  whatsappShareLink,
  type ThankYouFilter,
  type ThankYouImportSource,
} from "./schema";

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
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();
  const hasPhone = whatsappLink(item.phone, item.message) !== null;
  const shareUrl = whatsappShareLink(item.phone, item.message);

  function run(task: () => Promise<AlbumActionState>) {
    setError(null);
    startTransition(async () => {
      const result = await task();
      if (result.error) setError(result.error);
    });
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(item.message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Abaikan bila clipboard ditolak browser.
    }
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
      {!hasPhone ? (
        <p className="text-xs text-muted-foreground">{t("noPhoneFallbackHint")}</p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={shareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ variant: "default", size: "sm" })}
        >
          {t("openWhatsapp")}
        </a>
        <Button type="button" variant="outline" size="sm" onClick={() => void handleCopy()}>
          {copied ? t("copied") : t("copyMessage")}
        </Button>
        {editable ? (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() => run(() => setThankYouSentStatus(weddingId, item.id, !item.sentAt))}
            >
              {item.sentAt ? t("markUnsent") : t("markSent")}
            </Button>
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
  const defaultTemplate = String(t.raw("template"));
  const giftTemplate = String(t.raw("giftTemplate"));

  const [state, action, pending] = useActionState<AlbumActionState, FormData>(
    async (prev, formData) => {
      const rawName = String(formData.get("recipientName") ?? "");
      const rawGift = String(formData.get("giftLabel") ?? "");
      const rawMsg = String(formData.get("message") ?? "");
      formData.set("message", interpolateThankYou(rawMsg, { name: rawName, gift: rawGift }));
      return createThankYou(weddingId, prev, formData);
    },
    {},
  );

  const [name, setName] = useState("");
  const [giftLabel, setGiftLabel] = useState("");
  const [message, setMessage] = useState(defaultTemplate);
  const [filter, setFilter] = useState<ThankYouFilter>("all");
  const [query, setQuery] = useState("");
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importError, setImportError] = useState<AlbumError | null>(null);
  const [importing, startImport] = useTransition();

  const sentCount = useMemo(() => items.filter((item) => item.sentAt !== null).length, [items]);
  const sentPercent =
    items.length > 0 ? Math.min(100, Math.round((sentCount * 100) / items.length)) : 0;
  const visible = useMemo(
    () => filterThankYouMessages(items, { filter, query }),
    [items, filter, query],
  );

  function handleImport(source: ThankYouImportSource) {
    setImportError(null);
    setImportStatus(null);
    startImport(async () => {
      const result = await importThankYouRecipients(
        weddingId,
        source,
        defaultTemplate,
        giftTemplate,
      );
      if (result.error) {
        setImportError(result.error);
        return;
      }
      setImportStatus(
        t("importResult", { imported: result.imported ?? 0, skipped: result.skipped ?? 0 }),
      );
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {items.length > 0 ? (
        <div className="flex flex-col gap-3 rounded-3xl bg-nav p-6 text-nav-text shadow-card">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span id="ty-progress-label" className="text-sm font-medium text-nav-label">
              {t("progress", { sent: sentCount, total: items.length })}
            </span>
            <span className="text-2xl leading-none font-bold text-lime tabular-nums">
              {sentPercent}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-labelledby="ty-progress-label"
            aria-valuenow={sentPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2.5 w-full overflow-hidden rounded-full bg-plum-surface"
          >
            <div className="h-full rounded-full bg-lime" style={{ width: `${sentPercent}%` }} />
          </div>
        </div>
      ) : null}

      {editable ? (
        <div className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-heading text-2xl leading-none font-normal tracking-[-0.015em]">
                {t("importTitle")}
              </h2>
              <p className="text-xs text-muted-foreground">{t("importLead")}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={importing}
                onClick={() => handleImport("attending")}
              >
                {t("importAttending")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={importing}
                onClick={() => handleImport("gifts")}
              >
                {t("importGifts")}
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={importing}
                onClick={() => handleImport("all")}
              >
                {t("importAll")}
              </Button>
            </div>
          </div>
          {importStatus ? (
            <p role="status" className="text-xs font-medium text-brand-text">
              {importStatus}
            </p>
          ) : null}
          {importError ? (
            <p role="alert" className="text-xs font-semibold text-late">
              {t(`errors.${importError}`)}
            </p>
          ) : null}

          <form action={action} className="flex flex-col gap-3">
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
            <div className="grid gap-3 sm:grid-cols-2">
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
                <label htmlFor="ty-gift" className="text-sm font-medium">
                  {t("giftLabel")}
                </label>
                <Input
                  id="ty-gift"
                  name="giftLabel"
                  maxLength={120}
                  placeholder={t("giftPlaceholder")}
                  value={giftLabel}
                  onChange={(event) => setGiftLabel(event.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="ty-message" className="text-sm font-medium">
                  {t("message")}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setMessage(defaultTemplate)}
                  >
                    {t("useAttendingTemplate")}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setMessage(giftTemplate)}
                  >
                    {t("useGiftTemplate")}
                  </Button>
                </div>
              </div>
              <textarea
                id="ty-message"
                name="message"
                required
                maxLength={1000}
                rows={4}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                className={`${fieldClass} py-3 text-sm`}
              />
              <p className="text-xs text-muted-foreground">{String(t.raw("varsHint"))}</p>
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
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{t("viewOnly")}</p>
      )}

      {items.length > 0 ? (
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex min-w-48 flex-1 flex-col gap-1.5">
            <label htmlFor="ty-search" className="text-sm font-medium">
              {t("searchLabel")}
            </label>
            <Input
              id="ty-search"
              type="search"
              value={query}
              placeholder={t("searchPlaceholder")}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ty-filter" className="text-sm font-medium">
              {t("filterLabel")}
            </label>
            <select
              id="ty-filter"
              value={filter}
              onChange={(event) => setFilter(event.target.value as ThankYouFilter)}
              className={`${fieldClass} h-12`}
            >
              <option value="all">{t("filters.all")}</option>
              <option value="unsent">{t("filters.unsent")}</option>
              <option value="sent">{t("filters.sent")}</option>
            </select>
          </div>
        </div>
      ) : null}

      {items.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-border bg-card/60 p-8 text-center text-sm text-muted-foreground">
          {t("empty")}
        </p>
      ) : visible.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-border bg-card/60 p-8 text-center text-sm text-muted-foreground">
          {t("noMatch")}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {visible.map((item) => (
            <Row key={item.id} weddingId={weddingId} item={item} editable={editable} />
          ))}
        </ul>
      )}
    </div>
  );
}
