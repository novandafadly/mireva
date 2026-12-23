"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { BotanicalFlourish } from "@/components/botanical-flourish";
import { fieldClass } from "@/components/form-styles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatRupiah } from "@/lib/money";
import { createClient } from "@/lib/supabase/client";
import {
  confirmPhoto,
  createItem,
  deleteItem,
  linkBudget,
  preparePhotoUpload,
  setItemStatus,
  type SeserahanActionState,
  type SeserahanError,
} from "./actions";
import type { BudgetOption, SeserahanItem } from "./queries";
import { ITEM_STATUSES, PHOTO_MIME_TYPES, SESERAHAN_BUCKET, type PhotoMime } from "./schema";

type ClientError = SeserahanError | "upload" | "type" | "tooLarge";

function ItemRow({
  weddingId,
  item,
  editable,
  canLinkBudget,
  budgetOptions,
}: {
  weddingId: string;
  item: SeserahanItem;
  editable: boolean;
  canLinkBudget: boolean;
  budgetOptions: BudgetOption[];
}) {
  const t = useTranslations("seserahan");
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<ClientError | null>(null);
  const [pending, startTransition] = useTransition();

  function run(task: () => Promise<SeserahanActionState | ClientError | null>) {
    setError(null);
    startTransition(async () => {
      const result = await task();
      if (typeof result === "string") setError(result);
      else if (result?.error) setError(result.error);
    });
  }

  async function upload(file: File): Promise<ClientError | null> {
    if (!PHOTO_MIME_TYPES.includes(file.type as PhotoMime)) return "type";
    const slot = await preparePhotoUpload(weddingId, {
      mimeType: file.type as PhotoMime,
      size: file.size,
    });
    if ("error" in slot) return file.size > 5 * 1024 * 1024 ? "tooLarge" : slot.error;
    const { error: uploadError } = await createClient()
      .storage.from(SESERAHAN_BUCKET)
      .uploadToSignedUrl(slot.path, slot.token, file);
    if (uploadError) return "upload";
    const confirmed = await confirmPhoto(weddingId, item.id, slot.path);
    return confirmed.error ?? null;
  }

  const linked = budgetOptions.find((option) => option.id === item.budgetItemId);

  return (
    <li className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5 shadow-card sm:flex-row">
      {item.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- URL bertanda tangan dari Storage
        <img
          src={item.photoUrl}
          alt={item.name}
          className="size-24 shrink-0 rounded-2xl border border-border object-cover"
        />
      ) : null}
      <div className="flex flex-1 flex-col gap-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-semibold">
            {item.name} <span className="text-muted-foreground">×{item.quantity}</span>
          </h3>
          <span className="text-sm font-semibold text-brand-text tabular-nums">
            {formatRupiah(item.estimatedAmount)}
          </span>
        </div>
        {item.notes ? <p className="text-sm text-muted-foreground">{item.notes}</p> : null}

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor={`status-${item.id}`}>
            {t("status")}
          </label>
          <select
            id={`status-${item.id}`}
            value={item.status}
            disabled={!editable || pending}
            onChange={(event) => run(() => setItemStatus(weddingId, item.id, event.target.value))}
            className={`${fieldClass} h-11 w-auto`}
          >
            {ITEM_STATUSES.map((status) => (
              <option key={status} value={status}>
                {t(`statuses.${status}`)}
              </option>
            ))}
          </select>

          {budgetOptions.length > 0 || item.budgetItemId ? (
            <>
              <label className="sr-only" htmlFor={`budget-${item.id}`}>
                {t("budgetLink")}
              </label>
              <select
                id={`budget-${item.id}`}
                value={item.budgetItemId ?? ""}
                disabled={!editable || !canLinkBudget || pending}
                onChange={(event) =>
                  run(() => linkBudget(weddingId, item.id, event.target.value || null))
                }
                className={`${fieldClass} h-11 w-auto max-w-56`}
              >
                <option value="">{t("noBudgetLink")}</option>
                {budgetOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
            </>
          ) : null}
          {item.budgetItemId && !linked ? (
            <span className="text-xs text-muted-foreground">{t("linkedHidden")}</span>
          ) : null}
        </div>

        {editable ? (
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={input}
              type="file"
              accept={PHOTO_MIME_TYPES.join(",")}
              aria-label={t("photo")}
              disabled={pending}
              className="text-sm file:mr-3 file:h-9 file:cursor-pointer file:rounded-full file:border file:border-border file:bg-muted file:px-3.5 file:text-xs file:font-semibold hover:file:bg-btn-soft"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                run(async () => {
                  const result = await upload(file);
                  if (input.current) input.current.value = "";
                  return result;
                });
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() => {
                if (window.confirm(t("confirmDelete"))) run(() => deleteItem(weddingId, item.id));
              }}
            >
              {t("delete")}
            </Button>
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm font-semibold text-late">
            {t(`errors.${error}`)}
          </p>
        ) : null}
      </div>
    </li>
  );
}

export function SeserahanWorkspace({
  weddingId,
  items,
  editable,
  canLinkBudget,
  budgetOptions,
}: {
  weddingId: string;
  items: SeserahanItem[];
  editable: boolean;
  canLinkBudget: boolean;
  budgetOptions: BudgetOption[];
}) {
  const t = useTranslations("seserahan");
  const [state, action, pending] = useActionState<SeserahanActionState, FormData>(
    createItem.bind(null, weddingId),
    {},
  );
  const total = items.reduce((sum, item) => sum + item.estimatedAmount * item.quantity, 0);

  return (
    <div className="flex flex-col gap-6">
      {items.length > 0 ? (
        <section className="relative overflow-hidden rounded-3xl bg-nav p-6 text-nav-text shadow-card">
          <BotanicalFlourish className="absolute -right-8 -bottom-6 h-36 w-52 text-nav-label/60" />
          <div className="relative flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm font-medium text-nav-label">{t("total")}</p>
            <p className="text-2xl leading-none font-bold text-lime tabular-nums md:text-3xl">
              {formatRupiah(total)}
            </p>
          </div>
        </section>
      ) : null}

      {editable ? (
        <form
          action={action}
          className="grid gap-3 rounded-3xl border border-border bg-card p-5 shadow-card sm:grid-cols-[2fr_5rem_1fr_auto] sm:items-end"
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="seserahan-name" className="text-sm font-medium">
              {t("name")}
            </label>
            <Input id="seserahan-name" name="name" required maxLength={120} disabled={pending} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="seserahan-qty" className="text-sm font-medium">
              {t("quantity")}
            </label>
            <Input
              id="seserahan-qty"
              name="quantity"
              type="number"
              min={1}
              max={999}
              defaultValue={1}
              disabled={pending}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="seserahan-amount" className="text-sm font-medium">
              {t("amount")}
            </label>
            <Input
              id="seserahan-amount"
              name="amount"
              inputMode="numeric"
              placeholder="500.000"
              disabled={pending}
            />
          </div>
          <Button type="submit" disabled={pending}>
            {t("add")}
          </Button>
          {state.error ? (
            <p role="alert" className="text-sm font-semibold text-late sm:col-span-4">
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
            <ItemRow
              key={item.id}
              weddingId={weddingId}
              item={item}
              editable={editable}
              canLinkBudget={canLinkBudget}
              budgetOptions={budgetOptions}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
